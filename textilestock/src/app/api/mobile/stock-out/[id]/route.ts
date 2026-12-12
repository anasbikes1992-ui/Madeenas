import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { logActivity } from '@/lib/audit'
import { num } from '@/lib/money'
import {
  StockService,
  InsufficientStockError,
  LocationAccessError,
  assertLocationAccess,
} from '@/services/stock.service'

const DISPATCH_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STORE_KEEPER', 'SHOP_STAFF'])
const RECEIVE_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STORE_KEEPER', 'SHOP_STAFF'])

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')

  const role = (user.role ?? '').toUpperCase()
  const { id } = await params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const action = String((body as { action?: string }).action ?? '').toLowerCase()
  if (!action) {
    return fail('Action is required', 400, 'VALIDATION_ERROR')
  }

  const existing = await prisma.stockTransfer.findUnique({
    where: { id },
    include: {
      items: { include: { variant: { include: { product: true } } } },
      fromLocation: true,
      toLocation: true,
    },
  })

  if (!existing) return fail('Request not found', 404, 'NOT_FOUND')

  if (action === 'dispatch') {
    if (!DISPATCH_ROLES.has(role)) {
      return fail('Forbidden', 403, 'FORBIDDEN')
    }

    try {
      assertLocationAccess(user, existing.fromLocationId)
    } catch (err) {
      if (err instanceof LocationAccessError) {
        return fail('You can only dispatch from your assigned source location', 403, 'FORBIDDEN')
      }
      throw err
    }

    if (existing.status !== 'PENDING' && existing.status !== 'APPROVED') {
      return fail('Transfer cannot be dispatched in its current state', 409, 'INVALID_STATE')
    }

    try {
      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.stockTransfer.updateMany({
          where: { id, status: { in: ['PENDING', 'APPROVED'] } },
          data: {
            status: 'DISPATCHED',
            dispatchedAt: new Date(),
            dispatchedBy: user.id,
          },
        })
        if (claimed.count === 0) {
          throw new Error('TRANSFER_STATE_CHANGED')
        }

        for (const item of existing.items) {
          const qty = num(item.approvedQty ?? item.requestedQty)
          await StockService.decrementGuarded(tx, {
            variantId: item.variantId,
            locationId: existing.fromLocationId,
            quantity: qty,
            actorId: user.id,
            action: 'MOBILE_TRANSFER_DISPATCH',
            entity: 'StockTransfer',
            entityId: id,
            details: `Mobile dispatch for transfer ${existing.transferNo}`,
          })
          await tx.stockTransferItem.update({
            where: { id: item.id },
            data: { dispatchedQty: qty },
          })
        }

        return tx.stockTransfer.findUniqueOrThrow({
          where: { id },
          include: {
            items: { include: { variant: { include: { product: true } } } },
            fromLocation: { select: { name: true } },
            toLocation: { select: { name: true } },
          },
        })
      })

      await logActivity({
        userId: user.id,
        action: 'DISPATCH',
        entity: 'StockTransfer',
        entityId: id,
        details: `Mobile dispatch for transfer ${existing.transferNo}`,
      })

      return ok({ request: updated })
    } catch (err) {
      if (err instanceof InsufficientStockError) {
        return fail(err.message, 422, 'INSUFFICIENT_STOCK')
      }
      if (err instanceof Error && err.message === 'TRANSFER_STATE_CHANGED') {
        return fail('Transfer state changed concurrently', 409, 'INVALID_STATE')
      }
      return fail('Failed to dispatch transfer', 500, 'INTERNAL_ERROR')
    }
  }

  if (action === 'acknowledge' || action === 'receive') {
    if (!RECEIVE_ROLES.has(role)) {
      return fail('Forbidden', 403, 'FORBIDDEN')
    }

    try {
      assertLocationAccess(user, existing.toLocationId)
    } catch (err) {
      if (err instanceof LocationAccessError) {
        return fail('Only destination location staff can receive this transfer', 403, 'FORBIDDEN')
      }
      throw err
    }

    if (existing.status !== 'DISPATCHED' && existing.status !== 'IN_TRANSIT') {
      return fail('Transfer must be dispatched first', 409, 'INVALID_STATE')
    }

    try {
      const updated = await prisma.$transaction(async (tx) => {
        const receivedAt = new Date()
        const claimed = await tx.stockTransfer.updateMany({
          where: { id, status: { in: ['DISPATCHED', 'IN_TRANSIT'] } },
          data: {
            status: 'RECEIVED',
            receivedAt,
            receivedBy: user.id,
          },
        })
        if (claimed.count === 0) {
          throw new Error('TRANSFER_STATE_CHANGED')
        }

        for (const item of existing.items) {
          const qty = num(item.dispatchedQty ?? item.approvedQty ?? item.requestedQty)
          if (qty > 0 && existing.toLocationId) {
            await StockService.incrementUpsert(tx, {
              variantId: item.variantId,
              locationId: existing.toLocationId,
              quantity: qty,
              actorId: user.id,
              action: 'MOBILE_TRANSFER_RECEIVE',
              entity: 'StockTransfer',
              entityId: id,
              details: `Mobile receive for transfer ${existing.transferNo}`,
            })
          }
          await tx.stockTransferItem.update({
            where: { id: item.id },
            data: { receivedQty: qty },
          })
        }

        return tx.stockTransfer.findUniqueOrThrow({
          where: { id },
          include: {
            items: { include: { variant: { include: { product: true } } } },
            fromLocation: { select: { name: true } },
            toLocation: { select: { name: true } },
          },
        })
      })

      await logActivity({
        userId: user.id,
        action: 'RECEIVE',
        entity: 'StockTransfer',
        entityId: id,
        details: `Mobile receive for transfer ${existing.transferNo}`,
      })

      return ok({ request: updated })
    } catch (err) {
      if (err instanceof Error && err.message === 'TRANSFER_STATE_CHANGED') {
        return fail('Transfer state changed concurrently', 409, 'INVALID_STATE')
      }
      return fail('Failed to receive transfer', 500, 'INTERNAL_ERROR')
    }
  }

  return fail(`Unsupported action: ${action}`, 400, 'VALIDATION_ERROR')
}
