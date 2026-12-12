import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { logActivity } from '@/lib/audit'
import { num } from '@/lib/money'
import { withDurableIdempotency, IdempotencyConflictError } from '@/lib/idempotency'
import {
  StockService,
  InsufficientStockError,
  LocationAccessError,
  assertLocationAccess,
} from '@/services/stock.service'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (
    !hasPermission(user.role, 'inventory.read', user) &&
    !hasPermission(user.role, 'stock.request', user)
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const transfer = await prisma.stockTransfer.findUnique({
    where: { id },
    include: {
      fromLocation: true,
      toLocation: true,
      requestedByUser: { select: { id: true, name: true, role: true } },
      approvedByUser: { select: { id: true, name: true } },
      dispatchedByUser: { select: { id: true, name: true } },
      receivedByUser: { select: { id: true, name: true } },
      items: {
        include: {
          variant: {
            include: { product: { include: { category: true } } },
          },
        },
      },
    },
  })
  if (!transfer) return NextResponse.json({ error: 'Transfer not found' }, { status: 404 })
  return NextResponse.json(transfer)
}

interface ReceiveLineInput {
  itemId: string
  receivedQty: number
  discrepancyNote?: string | null
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const role = user.role
  const userLocationId = user.locationId
  const body = await request.json()
  const { action, useInTransit, receivedItems, discrepancyNote } = body as {
    action?: string
    useInTransit?: boolean
    receivedItems?: ReceiveLineInput[]
    discrepancyNote?: string
  }

  if (!action || typeof action !== 'string') {
    return NextResponse.json({ error: 'action is required' }, { status: 400 })
  }

  const existing = await prisma.stockTransfer.findUnique({
    where: { id },
    include: { fromLocation: true, toLocation: true, items: true },
  })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const idempotencyKey = request.headers.get('x-idempotency-key')

  try {
    if (action === 'approve') {
      if (!hasPermission(role, 'stock.approve', user)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      const updated = await prisma.stockTransfer.update({
        where: { id, status: 'PENDING' },
        data: {
          status: 'APPROVED',
          approvedBy: user.id,
          approvedAt: new Date(),
        },
      })
      await logActivity({
        userId: user.id,
        action: 'TRANSFER_APPROVE',
        entity: 'StockTransfer',
        entityId: id,
        details: `Approved transfer ${existing.transferNo}`,
      })
      return NextResponse.json(updated)
    }

    if (action === 'reject' || action === 'cancel') {
      const canApprove = hasPermission(role, 'stock.approve', user)
      const isPendingRequester =
        existing.status === 'PENDING' && existing.requestedBy === user.id
      if (!canApprove && !isPendingRequester) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      const allowedStatuses: Array<'PENDING' | 'APPROVED'> = canApprove
        ? ['PENDING', 'APPROVED']
        : ['PENDING']
      const cancelled = await prisma.stockTransfer.updateMany({
        where: { id, status: { in: allowedStatuses } },
        data: { status: 'CANCELLED' },
      })
      if (cancelled.count === 0) {
        return NextResponse.json(
          { error: 'Only pending or approved transfers can be cancelled' },
          { status: 409 }
        )
      }
      await logActivity({
        userId: user.id,
        action: `TRANSFER_${action.toUpperCase()}`,
        entity: 'StockTransfer',
        entityId: id,
        details: `Cancelled transfer ${existing.transferNo}`,
      })
      const updated = await prisma.stockTransfer.findUnique({ where: { id } })
      return NextResponse.json(updated)
    }

    if (action === 'dispatch') {
      if (!hasPermission(role, 'stock.dispatch', user)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      assertLocationAccess({ role, locationId: userLocationId }, existing.fromLocationId)

      const { result } = await withDurableIdempotency(
        `TRANSFER_DISPATCH:${id}`,
        idempotencyKey,
        user.id,
        async () => {
          return prisma.$transaction(async (tx) => {
            const targetStatus = useInTransit ? 'IN_TRANSIT' : 'DISPATCHED'
            const transition = await tx.stockTransfer.updateMany({
              where: { id, status: 'APPROVED' },
              data: {
                status: targetStatus,
                dispatchedBy: user.id,
                dispatchedAt: new Date(),
              },
            })
            if (transition.count === 0) {
              throw new Error('TRANSFER_NOT_DISPATCHABLE')
            }

            for (const item of existing.items) {
              const qty = num(item.approvedQty ?? item.requestedQty)
              await StockService.decrementGuarded(tx, {
                variantId: item.variantId,
                locationId: existing.fromLocationId,
                quantity: qty,
                actorId: user.id,
                action: 'TRANSFER_DISPATCH',
                entity: 'StockTransfer',
                entityId: id,
                details: `Dispatched ${qty} for ${existing.transferNo} from ${existing.fromLocation.code}`,
              })
              await tx.stockTransferItem.update({
                where: { id: item.id },
                data: { dispatchedQty: qty },
              })
            }

            return tx.stockTransfer.findUnique({ where: { id }, include: { items: true } })
          })
        }
      )
      return NextResponse.json(result)
    }

    if (action === 'acknowledge' || action === 'receive') {
      if (!hasPermission(role, 'stock.receive', user)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      assertLocationAccess({ role, locationId: userLocationId }, existing.toLocationId)

      const { result } = await withDurableIdempotency(
        `TRANSFER_RECEIVE:${id}`,
        idempotencyKey,
        user.id,
        async () => {
          return prisma.$transaction(async (tx) => {
            const lineMap = new Map((receivedItems ?? []).map((l) => [l.itemId, l]))
            let hasDiscrepancy = false

            for (const item of existing.items) {
              const dispatched = num(item.dispatchedQty ?? item.requestedQty)
              const override = lineMap.get(item.id)
              const received = override ? override.receivedQty : dispatched
              if (received < 0 || received > dispatched) {
                throw new Error(`INVALID_RECEIVED_QTY:${item.id}`)
              }
              if (received < dispatched) {
                hasDiscrepancy = true
              }
            }

            const nextStatus = hasDiscrepancy ? 'DISPUTED' : 'RECEIVED'
            const transition = await tx.stockTransfer.updateMany({
              where: { id, status: { in: ['DISPATCHED', 'IN_TRANSIT'] } },
              data: {
                status: nextStatus,
                receivedBy: user.id,
                receivedAt: new Date(),
                note: discrepancyNote
                  ? [existing.note, `Discrepancy: ${discrepancyNote}`].filter(Boolean).join(' | ')
                  : existing.note,
              },
            })
            if (transition.count === 0) {
              throw new Error('TRANSFER_NOT_RECEIVABLE')
            }

            for (const item of existing.items) {
              const dispatched = num(item.dispatchedQty ?? item.requestedQty)
              const override = lineMap.get(item.id)
              const received = override ? override.receivedQty : dispatched

              if (received > 0) {
                await StockService.incrementUpsert(tx, {
                  variantId: item.variantId,
                  locationId: existing.toLocationId,
                  quantity: received,
                  actorId: user.id,
                  action: hasDiscrepancy ? 'TRANSFER_PARTIAL_RECEIVE' : 'TRANSFER_RECEIVE',
                  entity: 'StockTransfer',
                  entityId: id,
                  details: `Received ${received}/${dispatched} for ${existing.transferNo} at ${existing.toLocation.code}`,
                })
              }

              await tx.stockTransferItem.update({
                where: { id: item.id },
                data: {
                  receivedQty: received,
                  discrepancyNote:
                    override?.discrepancyNote ??
                    (received < dispatched ? `Short ${dispatched - received}` : null),
                },
              })
            }

            return tx.stockTransfer.findUnique({ where: { id }, include: { items: true } })
          })
        }
      )
      return NextResponse.json(result)
    }

    if (action === 'resolve_discrepancy') {
      if (!hasPermission(role, 'stock.approve', user)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      const updated = await prisma.$transaction(async (tx) => {
        const transition = await tx.stockTransfer.updateMany({
          where: { id, status: { in: ['DISPUTED', 'PARTIAL_RECEIVED'] } },
          data: {
            status: 'RECEIVED',
            note: discrepancyNote
              ? [existing.note, `Resolved: ${discrepancyNote}`].filter(Boolean).join(' | ')
              : existing.note,
          },
        })
        if (transition.count === 0) {
          throw new Error('TRANSFER_NOT_DISPUTED')
        }
        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: 'TRANSFER_DISCREPANCY_RESOLVED',
            entity: 'StockTransfer',
            entityId: id,
            details: discrepancyNote ?? `Resolved discrepancy on ${existing.transferNo}`,
          },
        })
        return tx.stockTransfer.findUnique({ where: { id }, include: { items: true } })
      })
      return NextResponse.json(updated)
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 })
  } catch (err: unknown) {
    if (err instanceof InsufficientStockError) {
      return NextResponse.json(
        { error: `Insufficient stock at source location for variant ${err.variantId}` },
        { status: 422 }
      )
    }
    if (err instanceof LocationAccessError) {
      return NextResponse.json({ error: err.message }, { status: 403 })
    }
    if (err instanceof IdempotencyConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 })
    }
    const message = err instanceof Error ? err.message : ''
    if (message === 'TRANSFER_NOT_DISPATCHABLE') {
      return NextResponse.json({ error: 'Transfer must be approved before dispatch' }, { status: 409 })
    }
    if (message === 'TRANSFER_NOT_RECEIVABLE') {
      return NextResponse.json(
        { error: 'Transfer must be dispatched or in-transit before receiving' },
        { status: 409 }
      )
    }
    if (message === 'TRANSFER_NOT_DISPUTED') {
      return NextResponse.json({ error: 'Transfer is not in disputed state' }, { status: 409 })
    }
    if (message.startsWith('INVALID_RECEIVED_QTY:')) {
      return NextResponse.json(
        { error: 'Received quantity cannot be negative or exceed dispatched quantity' },
        { status: 400 }
      )
    }
    console.error('transfers PATCH:', err)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }
}
