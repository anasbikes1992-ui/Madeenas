import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { num } from '@/lib/money'
import {
  StockService,
  InsufficientStockError,
  LocationAccessError,
  assertLocationAccess,
} from '@/services/stock.service'
import { withDurableIdempotency, IdempotencyConflictError } from '@/lib/idempotency'

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (
    !hasPermission(user.role, 'inventory.read', user) &&
    !hasPermission(user.role, 'stock.dispatch', user)
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const limit = Math.min(Number(searchParams.get('limit') || 100), 200)

  const transfers = await prisma.stockTransfer.findMany({
    where: {
      status: { in: ['DISPATCHED', 'IN_TRANSIT', 'PARTIAL_RECEIVED', 'DISPUTED', 'RECEIVED'] },
    },
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: {
      fromLocation: true,
      toLocation: true,
      items: {
        include: {
          variant: {
            include: { product: { include: { category: true } } },
          },
        },
      },
    },
  })

  const requests = transfers.flatMap((t) =>
    t.items.map((item) => ({
      id: t.id,
      lineId: item.id,
      transferNo: t.transferNo,
      status: t.status,
      fromLocation: t.fromLocation,
      toLocation: t.toLocation,
      quantityRequested: num(item.requestedQty),
      quantityApproved: item.approvedQty != null ? num(item.approvedQty) : null,
      quantityDispatched: item.dispatchedQty != null ? num(item.dispatchedQty) : null,
      quantityReceived: item.receivedQty != null ? num(item.receivedQty) : null,
      createdAt: t.createdAt,
      product: {
        name: item.variant.product.name,
        unit: item.variant.stockUnit,
        category: item.variant.product.category,
      },
    }))
  )

  return NextResponse.json({ requests })
}

export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!hasPermission(user.role, 'stock.dispatch', user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json()
  const { fromLocationId, toLocationId, note, items } = body as {
    fromLocationId?: string
    toLocationId?: string
    note?: string
    items?: Array<{ variantId?: string; productColorId?: string; quantityDispatched?: number }>
  }

  if (!fromLocationId || !toLocationId || !Array.isArray(items) || items.length === 0) {
    return NextResponse.json(
      { error: 'fromLocationId, toLocationId and items are required' },
      { status: 400 }
    )
  }

  if (fromLocationId === toLocationId) {
    return NextResponse.json(
      { error: 'Source and destination locations must be different' },
      { status: 400 }
    )
  }

  const normalizedItems: Array<{ variantId: string; qty: number }> = []
  for (const i of items) {
    const variantId = (i.variantId || i.productColorId || '').trim()
    const qty = Number(i.quantityDispatched)
    if (!variantId || !(qty > 0 && Number.isFinite(qty))) {
      return NextResponse.json(
        { error: 'Each item requires a valid variantId and positive quantityDispatched' },
        { status: 400 }
      )
    }
    normalizedItems.push({ variantId, qty })
  }

  const idempotencyKey = request.headers.get('x-idempotency-key')

  try {
    assertLocationAccess(user, fromLocationId)

    const { result } = await withDurableIdempotency(
      'WEB_STOCK_SEND',
      idempotencyKey,
      user.id,
      async () => {
        const transferNo = `TRN-${Date.now()}`
        return prisma.$transaction(async (tx) => {
          const transfer = await tx.stockTransfer.create({
            data: {
              transferNo,
              fromLocationId,
              toLocationId,
              requestedBy: user.id,
              dispatchedBy: user.id,
              dispatchedAt: new Date(),
              status: 'IN_TRANSIT',
              note: note ?? null,
              items: {
                create: normalizedItems.map((i) => ({
                  variantId: i.variantId,
                  requestedQty: i.qty,
                  approvedQty: i.qty,
                  dispatchedQty: i.qty,
                })),
              },
            },
            include: { items: true },
          })

          for (const item of transfer.items) {
            await StockService.decrementGuarded(tx, {
              variantId: item.variantId,
              locationId: fromLocationId,
              quantity: num(item.dispatchedQty),
              actorId: user.id,
              action: 'STOCK_SEND_DISPATCH',
              entity: 'StockTransfer',
              entityId: transfer.id,
            })
          }

          return transfer
        })
      }
    )

    return NextResponse.json({ transfer: result }, { status: 201 })
  } catch (err) {
    if (err instanceof InsufficientStockError)
      return NextResponse.json({ error: err.message }, { status: 422 })
    if (err instanceof LocationAccessError)
      return NextResponse.json({ error: err.message }, { status: 403 })
    if (err instanceof IdempotencyConflictError)
      return NextResponse.json({ error: err.message }, { status: 409 })
    return NextResponse.json({ error: 'Failed to send stock' }, { status: 500 })
  }
}
