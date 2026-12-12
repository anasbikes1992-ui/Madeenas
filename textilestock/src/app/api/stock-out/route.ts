import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { logActivity } from '@/lib/audit'
import { num } from '@/lib/money'

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (
    !hasPermission(user.role, 'inventory.read', user) &&
    !hasPermission(user.role, 'stock.request', user)
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { searchParams } = new URL(request.url)
  const statusParam = searchParams.get('status')
  const mine = searchParams.get('mine') === '1'
  const assignedToMe = searchParams.get('assignedToMe') === '1'
  const limit = Math.min(Number(searchParams.get('limit') || 50), 200)

  const where: Record<string, unknown> = {}
  if (statusParam) {
    const statuses = statusParam.split(',').map((s) => s.trim()).filter(Boolean)
    if (statuses.length > 0) where.status = { in: statuses }
  }
  if (mine) where.requestedBy = user.id
  if (assignedToMe && user.locationId) where.toLocationId = user.locationId

  const transfers = await prisma.stockTransfer.findMany({
    where,
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: {
      fromLocation: true,
      toLocation: true,
      requestedByUser: { select: { id: true, name: true, role: true } },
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
      requestedBy: t.requestedByUser,
      quantityRequested: num(item.requestedQty),
      quantityApproved: item.approvedQty != null ? num(item.approvedQty) : null,
      quantityDispatched: item.dispatchedQty != null ? num(item.dispatchedQty) : null,
      quantityReceived: item.receivedQty != null ? num(item.receivedQty) : null,
      note: t.note,
      createdAt: t.createdAt,
      receivedAt: t.receivedAt,
      product: {
        name: item.variant.product.name,
        unit: item.variant.stockUnit,
        category: item.variant.product.category,
      },
      variant: item.variant,
    }))
  )

  return NextResponse.json({ requests })
}

export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!hasPermission(user.role, 'stock.request', user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json()
  const { fromLocationId, toLocationId, note, items } = body as {
    fromLocationId?: string
    toLocationId?: string
    note?: string
    items?: Array<{ variantId?: string; productColorId?: string; quantityRequested?: number }>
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

  const normalizedItems: Array<{ variantId: string; requestedQty: number }> = []
  for (const i of items) {
    const variantId = (i.variantId || i.productColorId || '').trim()
    const qty = Number(i.quantityRequested)
    if (!variantId || !(qty > 0 && Number.isFinite(qty))) {
      return NextResponse.json(
        { error: 'Each item requires a valid variantId and positive quantityRequested' },
        { status: 400 }
      )
    }
    normalizedItems.push({ variantId, requestedQty: qty })
  }

  const transferNo = `REQ-${Date.now()}`
  const transfer = await prisma.stockTransfer.create({
    data: {
      transferNo,
      fromLocationId,
      toLocationId,
      requestedBy: user.id,
      status: 'PENDING',
      note: note ?? null,
      items: {
        create: normalizedItems,
      },
    },
    include: { items: true },
  })

  await logActivity({
    userId: user.id,
    action: 'TRANSFER_REQUEST_CREATE',
    entity: 'StockTransfer',
    entityId: transfer.id,
    details: `Created web stock-out request ${transferNo}`,
  })

  return NextResponse.json({ transfer }, { status: 201 })
}
