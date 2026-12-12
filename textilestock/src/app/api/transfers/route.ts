import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { logActivity } from '@/lib/audit'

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
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
  const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)))
  const statusParam = searchParams.get('status')

  const where: Record<string, unknown> = {}
  if (statusParam) {
    const statuses = statusParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (statuses.length > 0) {
      where.status = { in: statuses }
    }
  }

  const [requests, total] = await Promise.all([
    prisma.stockTransfer.findMany({
      where,
      include: {
        fromLocation: true,
        toLocation: true,
        requestedByUser: { select: { id: true, name: true, role: true } },
        items: {
          include: { variant: { include: { product: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.stockTransfer.count({ where }),
  ])

  return NextResponse.json({ requests, total })
}

export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!hasPermission(user.role, 'stock.request', user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json()
  if (
    !body.fromLocationId ||
    !body.toLocationId ||
    !Array.isArray(body.items) ||
    body.items.length === 0
  ) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  if (body.fromLocationId === body.toLocationId) {
    return NextResponse.json(
      { error: 'Source and destination locations must be different' },
      { status: 400 }
    )
  }

  const normalizedItems: Array<{ variantId: string; requestedQty: number }> = []
  for (const item of body.items as Array<{
    variantId?: string
    productColorId?: string
    productId?: string
    quantityRequested?: number
    quantity?: number
  }>) {
    const variantId = (item.variantId || item.productColorId || item.productId || '').trim()
    const qty = Number(item.quantityRequested ?? item.quantity ?? 0)
    if (!variantId || !(qty > 0 && Number.isFinite(qty))) {
      return NextResponse.json(
        { error: 'Each transfer line requires a valid variantId and positive quantity' },
        { status: 400 }
      )
    }
    normalizedItems.push({ variantId, requestedQty: qty })
  }

  const transferNo = `TRF-${Date.now()}`
  const transfer = await prisma.stockTransfer.create({
    data: {
      transferNo,
      fromLocationId: body.fromLocationId,
      toLocationId: body.toLocationId,
      requestedBy: user.id,
      note: body.note ?? null,
      items: {
        create: normalizedItems,
      },
    },
    include: {
      items: true,
    },
  })

  await logActivity({
    userId: user.id,
    action: 'TRANSFER_CREATE',
    entity: 'StockTransfer',
    entityId: transfer.id,
    details: `Created transfer ${transferNo}`,
  })

  return NextResponse.json(
    {
      batch: {
        count: 1,
        items: [transfer],
      },
    },
    { status: 201 }
  )
}
