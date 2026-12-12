/**
 * Returns & Refunds Management Service
 * Handles return requests, approvals, stock restoration, and refund processing
 */

import { prisma } from '@/lib/db'
import { z } from 'zod'
import { money, round2, mul, num } from '@/lib/money'
import { CreditEntryType, type Prisma } from '@prisma/client'
import { StockService } from '@/services/stock.service'
import { dispatchReturnNotification } from './notification-dispatcher.service'

export const createReturnSchema = z.object({
  saleId: z.string().min(1),
  items: z
    .array(
      z.object({
        saleItemId: z.string().min(1),
        quantity: z.number().positive(),
        reason: z.enum([
          'DEFECTIVE',
          'WRONG_ITEM',
          'SIZE_ISSUE',
          'COLOR_MISMATCH',
          'DAMAGED',
          'NOT_AS_DESCRIBED',
          'CHANGED_MIND',
          'OTHER',
        ]),
        note: z.string().max(500).optional(),
        images: z.array(z.string().url()).max(5).optional(),
      })
    )
    .min(1)
    .max(20),
  customerNote: z.string().max(1000).optional(),
  preferredResolution: z.enum(['REFUND', 'EXCHANGE', 'STORE_CREDIT']).default('REFUND'),
})

export type CreateReturnRequest = z.infer<typeof createReturnSchema>

export enum ReturnStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  COMPLETED = 'COMPLETED',
}

const ITEMS_RECEIVED_TAG = '[ITEMS_RECEIVED]'

// =============================================================================
// CREATE RETURN REQUEST
// =============================================================================

export async function createReturnRequest(
  actorUserOrCustomerId: string,
  rawInput: CreateReturnRequest
) {
  const data = createReturnSchema.parse(rawInput)

  const [sale, actorUser] = await Promise.all([
    prisma.sale.findUnique({
      where: { id: data.saleId },
      include: {
        items: true,
        customer: { select: { id: true, email: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: actorUserOrCustomerId },
      select: { id: true, email: true, role: true },
    }),
  ])

  if (!sale || sale.deletedAt !== null) {
    throw new Error('Sale not found')
  }

  const isStaff =
    actorUser && ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'FINANCE'].includes(actorUser.role)
  const matchesCustomerId = sale.customerId === actorUserOrCustomerId
  const matchesCustomerEmail =
    Boolean(actorUser?.email) &&
    Boolean(sale.customer?.email) &&
    sale.customer!.email!.toLowerCase() === actorUser!.email.toLowerCase()

  if (!isStaff && !matchesCustomerId && !matchesCustomerEmail) {
    throw new Error('Unauthorized: Sale does not belong to this customer')
  }

  const resolvedCustomerId = sale.customerId ?? null

  const saleItemIds = data.items.map((item) => item.saleItemId)
  const saleItems = await prisma.saleItem.findMany({
    where: {
      id: { in: saleItemIds },
      saleId: data.saleId,
    },
    include: { variant: true },
  })

  if (saleItems.length !== data.items.length) {
    throw new Error('Some sale items not found or do not belong to this sale')
  }

  const priorReturns = await prisma.returnItem.groupBy({
    by: ['saleItemId'],
    where: {
      saleItemId: { in: saleItemIds },
      return: { status: { not: 'REJECTED' } },
    },
    _sum: { quantity: true },
  })
  const returnedSoFar = new Map(priorReturns.map((r) => [r.saleItemId, num(r._sum.quantity)]))

  let totalRefund = money(0)
  const returnItemsData = data.items.map((item) => {
    const saleItem = saleItems.find((si) => si.id === item.saleItemId)
    if (!saleItem) throw new Error('Sale item not found')

    const alreadyReturned = returnedSoFar.get(item.saleItemId) ?? 0
    const remaining = num(saleItem.saleQty) - alreadyReturned
    if (item.quantity > remaining) {
      throw new Error(
        `Return quantity exceeds remaining purchased quantity (${remaining} left of ${num(saleItem.saleQty)})`
      )
    }

    const refundAmount = round2(
      mul(money(saleItem.total).dividedBy(money(saleItem.saleQty)), item.quantity)
    )
    totalRefund = totalRefund.plus(refundAmount)

    return {
      saleItemId: item.saleItemId,
      variantId: saleItem.variantId,
      quantity: item.quantity,
      unitPrice: saleItem.unitPrice,
      refundAmount,
      reason: item.reason,
      note: item.note || null,
      images: item.images || [],
    }
  })

  const returnNumber = await generateReturnNumber()

  const returnRequest = await prisma.return.create({
    data: {
      returnNumber,
      saleId: data.saleId,
      customerId: resolvedCustomerId,
      status: 'PENDING',
      customerNote: data.customerNote || null,
      totalRefundAmount: round2(totalRefund),
      items: {
        create: returnItemsData,
      },
    },
    include: {
      items: {
        include: {
          variant: { include: { product: { select: { id: true, name: true } } } },
        },
      },
      sale: true,
      customer: true,
    },
  })

  return returnRequest
}

// =============================================================================
// APPROVE RETURN
// =============================================================================

export async function approveReturn(
  returnId: string,
  approvedBy: string,
  adjustedRefundAmount?: number,
  adminNote?: string
) {
  const returnRequest = await prisma.return.findUnique({
    where: { id: returnId },
    include: { items: true },
  })

  if (!returnRequest) {
    throw new Error('Return request not found')
  }

  if (returnRequest.status !== 'PENDING') {
    throw new Error('Return request cannot be approved in current status')
  }

  const finalRefundAmount = round2(adjustedRefundAmount ?? returnRequest.totalRefundAmount)
  if (finalRefundAmount.lessThan(0)) {
    throw new Error('Approved refund cannot be negative')
  }
  if (finalRefundAmount.greaterThan(money(returnRequest.totalRefundAmount))) {
    throw new Error('Approved refund cannot exceed the requested refund amount')
  }

  const claimed = await prisma.return.updateMany({
    where: { id: returnId, status: 'PENDING' },
    data: {
      status: 'APPROVED',
      approvedBy,
      approvedAt: new Date(),
      approvedRefundAmount: finalRefundAmount,
      adminNote: adminNote || null,
    },
  })
  if (claimed.count === 0) {
    throw new Error('Return status changed concurrently')
  }

  const updated = await prisma.return.findUniqueOrThrow({
    where: { id: returnId },
    include: {
      items: {
        include: { variant: { include: { product: { select: { id: true, name: true } } } } },
      },
      customer: true,
    },
  })

  await dispatchReturnNotification('RETURN_APPROVED', updated as any).catch((err) => {
    console.error('[Notification Error]:', err)
  })

  return updated
}

// =============================================================================
// REJECT RETURN
// =============================================================================

export async function rejectReturn(
  returnId: string,
  _approvedBy: string,
  rejectionReason: string
) {
  const returnRequest = await prisma.return.findUnique({
    where: { id: returnId },
  })

  if (!returnRequest) {
    throw new Error('Return request not found')
  }

  if (
    returnRequest.status !== 'PENDING' ||
    (returnRequest.adminNote && returnRequest.adminNote.includes(ITEMS_RECEIVED_TAG))
  ) {
    throw new Error('Only pending returns can be rejected')
  }

  const claimed = await prisma.return.updateMany({
    where: { id: returnId, status: 'PENDING' },
    data: {
      status: 'REJECTED',
      adminNote: rejectionReason,
    },
  })
  if (claimed.count === 0) {
    throw new Error('Only pending returns can be rejected')
  }

  const updated = await prisma.return.findUniqueOrThrow({
    where: { id: returnId },
    include: {
      customer: true,
    },
  })

  await dispatchReturnNotification('RETURN_REJECTED', updated as any).catch((err) => {
    console.error('[Notification Error]:', err)
  })

  return updated
}

// =============================================================================
// MARK ITEMS RECEIVED
// =============================================================================

export async function markItemsReceived(
  returnId: string,
  actorId: string,
  inspectionNote?: string,
  condition?: 'GOOD' | 'ACCEPTABLE' | 'DAMAGED'
) {
  const returnRequest = await prisma.return.findUnique({
    where: { id: returnId },
    include: {
      items: {
        include: {
          variant: true,
          saleItem: { select: { saleToStockFactor: true } },
        },
      },
      sale: {
        select: {
          locationId: true,
        },
      },
    },
  })

  if (!returnRequest) {
    throw new Error('Return request not found')
  }

  if (returnRequest.status !== 'APPROVED') {
    throw new Error('Return must be approved before marking items as received')
  }

  if (returnRequest.adminNote && returnRequest.adminNote.includes(ITEMS_RECEIVED_TAG)) {
    throw new Error('Returned items have already been marked as received')
  }

  const saleLocationId = returnRequest.sale.locationId
  if (!saleLocationId) {
    throw new Error('Cannot restore stock: sale location is missing')
  }

  const nextNote = [
    returnRequest.adminNote,
    `${ITEMS_RECEIVED_TAG} Condition=${condition ?? 'UNSPECIFIED'}`,
    inspectionNote,
  ]
    .filter(Boolean)
    .join(' | ')

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.return.updateMany({
      where: {
        id: returnId,
        status: 'APPROVED',
        OR: [{ adminNote: null }, { NOT: { adminNote: { contains: ITEMS_RECEIVED_TAG } } }],
      },
      data: {
        adminNote: nextNote,
      },
    })
    if (claimed.count === 0) {
      throw new Error('Returned items have already been marked as received')
    }

    if (condition === 'GOOD' || condition === 'ACCEPTABLE') {
      for (const item of returnRequest.items) {
        const factor = num(item.saleItem?.saleToStockFactor, 1)
        const stockQty = Number((num(item.quantity) * (factor > 0 ? factor : 1)).toFixed(3))
        if (stockQty <= 0) continue

        const { previousQty, newQty } = await StockService.incrementUpsert(tx, {
          variantId: item.variantId,
          locationId: saleLocationId,
          quantity: stockQty,
          actorId,
          action: 'RETURN_STOCK_RESTORE',
          entity: 'Return',
          entityId: returnId,
          details: `Restored ${stockQty} ${item.variant.stockUnit} from return ${returnRequest.returnNumber}`,
        })

        await tx.stockAdjustment.create({
          data: {
            locationId: saleLocationId,
            variantId: item.variantId,
            previousQuantity: previousQty,
            countedQuantity: newQty,
            delta: stockQty,
            reason: 'CORRECTION',
            note: `Return ${returnRequest.returnNumber} (${condition})`,
            adjustedBy: actorId,
          },
        })
      }
    }

    return tx.return.findUniqueOrThrow({ where: { id: returnId } })
  })
}

// =============================================================================
// PROCESS REFUND
// =============================================================================

export async function processRefund(
  returnId: string,
  _approvedBy: string,
  refundMethod: 'BANK_TRANSFER' | 'STORE_CREDIT' | 'ORIGINAL_METHOD',
  transactionReference?: string
) {
  const returnRequest = await prisma.return.findUnique({
    where: { id: returnId },
  })

  if (!returnRequest) {
    throw new Error('Return request not found')
  }

  if (returnRequest.status !== 'APPROVED') {
    throw new Error('Return must be approved before processing refund')
  }

  const refundAmount = round2(
    returnRequest.approvedRefundAmount ?? returnRequest.totalRefundAmount
  )

  if (refundMethod === 'STORE_CREDIT' && !returnRequest.customerId) {
    throw new Error('Store credit requires a customer on the return')
  }

  const nextNote = [
    returnRequest.adminNote,
    transactionReference ? `Transaction Ref: ${transactionReference}` : null,
  ]
    .filter(Boolean)
    .join(' | ')

  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.return.updateMany({
      where: { id: returnId, status: 'APPROVED' },
      data: {
        status: 'COMPLETED',
        refundMethod,
        ...(nextNote ? { adminNote: nextNote } : {}),
      },
    })
    if (claimed.count === 0) {
      throw new Error('Refund already processed or return not in approved state')
    }

    if (
      refundMethod === 'STORE_CREDIT' &&
      returnRequest.customerId &&
      refundAmount.greaterThan(0)
    ) {
      const ledger = await tx.creditLedger.upsert({
        where: { customerId: returnRequest.customerId },
        update: {},
        create: { customerId: returnRequest.customerId },
        select: { id: true, totalOwed: true },
      })

      const newBalance = round2(money(ledger.totalOwed).minus(refundAmount))

      await tx.creditEntry.create({
        data: {
          ledgerId: ledger.id,
          type: CreditEntryType.REFUND_CREDIT,
          amount: refundAmount,
          balance: newBalance,
          note: `Store credit for return ${returnRequest.returnNumber}`,
        },
      })

      await tx.creditLedger.update({
        where: { id: ledger.id },
        data: {
          totalOwed: newBalance,
          lastActivity: new Date(),
        },
      })
    }

    return tx.return.findUniqueOrThrow({
      where: { id: returnId },
      include: { customer: true },
    })
  })

  await dispatchReturnNotification('RETURN_REFUNDED', updated as any).catch((err) => {
    console.error('[Notification Error]:', err)
  })

  return updated
}

// =============================================================================
// LIST RETURNS
// =============================================================================

export async function listReturns(filters: {
  customerId?: string
  customerEmail?: string
  status?: string
  page?: number
  limit?: number
}) {
  const { customerId, customerEmail, status, page = 1, limit = 20 } = filters

  const where: Prisma.ReturnWhereInput = {}
  if (customerId || customerEmail) {
    const orClauses: Prisma.ReturnWhereInput[] = []
    if (customerId) orClauses.push({ customerId })
    if (customerEmail) {
      orClauses.push({ customer: { email: { equals: customerEmail, mode: 'insensitive' } } })
    }
    where.OR = orClauses
  }
  if (status && Object.values(ReturnStatus).includes(status as ReturnStatus)) {
    where.status = status as ReturnStatus
  }

  const safePage = Math.max(1, page)
  const safeLimit = Math.min(100, Math.max(1, limit))

  const [returns, total] = await Promise.all([
    prisma.return.findMany({
      where,
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: { select: { id: true, name: true } },
              },
            },
          },
        },
        customer: {
          select: { id: true, name: true, email: true },
        },
        sale: {
          select: { id: true, receiptNo: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    prisma.return.count({ where }),
  ])

  return { returns, total, page: safePage, limit: safeLimit }
}

// =============================================================================
// HELPERS
// =============================================================================

async function generateReturnNumber(): Promise<string> {
  const year = new Date().getFullYear()
  const lastReturn = await prisma.return.findFirst({
    where: {
      returnNumber: { startsWith: `RET-${year}-` },
    },
    orderBy: { createdAt: 'desc' },
    select: { returnNumber: true },
  })

  let sequence = 1
  if (lastReturn) {
    const match = lastReturn.returnNumber.match(/RET-\d{4}-(\d{4})/)
    if (match) {
      sequence = parseInt(match[1], 10) + 1
    }
  }

  return `RET-${year}-${sequence.toString().padStart(4, '0')}`
}
