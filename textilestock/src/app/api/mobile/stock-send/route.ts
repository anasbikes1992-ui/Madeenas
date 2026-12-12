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
import { z } from 'zod'

const ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STORE_KEEPER', 'SHOP_STAFF'])

const stockSendItemSchema = z.object({
  variantId: z.string().min(1),
  quantityDispatched: z.number().positive(),
})

const stockSendCreateSchema = z.object({
  fromLocationId: z.string().min(1),
  toLocationId: z.string().min(1),
  items: z.array(stockSendItemSchema).min(1),
  note: z.string().optional(),
  referenceInvoice: z.string().optional(),
})

export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')

  const role = (user.role ?? '').toUpperCase()
  if (!ALLOWED_ROLES.has(role)) return fail('Forbidden', 403, 'FORBIDDEN')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = stockSendCreateSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR')

  const payload = parsed.data
  if (payload.fromLocationId === payload.toLocationId) {
    return fail('Source and destination must be different', 400, 'VALIDATION_ERROR')
  }

  try {
    assertLocationAccess(user, payload.fromLocationId)
  } catch (err) {
    if (err instanceof LocationAccessError) return fail(err.message, 403, 'FORBIDDEN')
    throw err
  }

  const uniqueCount = new Set(payload.items.map((item) => item.variantId)).size
  if (uniqueCount !== payload.items.length) {
    return fail('Duplicate variants are not allowed', 400, 'VALIDATION_ERROR')
  }

  const variantIds = payload.items.map((item) => item.variantId)
  const [fromLocation, toLocation, variants] = await Promise.all([
    prisma.location.findUnique({
      where: { id: payload.fromLocationId },
      select: { id: true, isActive: true, name: true },
    }),
    prisma.location.findUnique({
      where: { id: payload.toLocationId },
      select: { id: true, isActive: true, name: true },
    }),
    prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: { id: true, isActive: true, product: { select: { name: true } } },
    }),
  ])

  if (!fromLocation || !fromLocation.isActive)
    return fail('Source location not found', 404, 'NOT_FOUND')
  if (!toLocation || !toLocation.isActive)
    return fail('Destination location not found', 404, 'NOT_FOUND')

  const variantMap = new Map(variants.map((v) => [v.id, v]))
  for (const item of payload.items) {
    const variant = variantMap.get(item.variantId)
    if (!variant || !variant.isActive) return fail('Variant not found', 404, 'NOT_FOUND')
  }

  const transferNo = 'TRN-' + Date.now().toString()

  try {
    const transfer = await prisma.$transaction(async (tx) => {
      const created = await tx.stockTransfer.create({
        data: {
          transferNo,
          fromLocationId: payload.fromLocationId,
          toLocationId: payload.toLocationId,
          requestedBy: user.id,
          dispatchedBy: user.id,
          dispatchedAt: new Date(),
          status: 'DISPATCHED',
          note: payload.note ?? payload.referenceInvoice ?? null,
          items: {
            create: payload.items.map((item) => ({
              variantId: item.variantId,
              requestedQty: item.quantityDispatched,
              approvedQty: item.quantityDispatched,
              dispatchedQty: item.quantityDispatched,
            })),
          },
        },
        include: { items: true },
      })

      for (const item of created.items) {
        await StockService.decrementGuarded(tx, {
          variantId: item.variantId,
          locationId: payload.fromLocationId,
          quantity: num(item.dispatchedQty),
          actorId: user.id,
          action: 'MOBILE_SEND_DISPATCH',
          entity: 'StockTransfer',
          entityId: created.id,
          details: `Mobile direct send ${transferNo} from ${fromLocation.name} to ${toLocation.name}`,
        })
      }

      return created
    })

    await logActivity({
      userId: user.id,
      action: 'SEND_CREATE',
      entity: 'StockTransfer',
      entityId: transfer.id,
      details: `Mobile direct send ${transferNo} from ${fromLocation.name} to ${toLocation.name}`,
    })

    return ok(
      { batch: { transferNo, count: transfer.items.length, items: transfer.items } },
      201
    )
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return fail(error.message, 422, 'INSUFFICIENT_STOCK')
    }
    return fail('Failed to create direct send', 500, 'INTERNAL_ERROR')
  }
}

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')

  const role = (user.role ?? '').toUpperCase()
  if (!ALLOWED_ROLES.has(role)) return fail('Forbidden', 403, 'FORBIDDEN')

  const { searchParams } = new URL(request.url)
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10))
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') ?? '20', 10)))
  const userLocationId = user.locationId ?? null

  const where: Record<string, unknown> = {}
  if (role === 'STORE_KEEPER' || role === 'SHOP_STAFF') {
    if (!userLocationId) {
      where.requestedBy = user.id
    } else {
      where.OR = [
        { requestedBy: user.id },
        { fromLocationId: userLocationId },
        { toLocationId: userLocationId },
      ]
    }
  }

  const [requests, total] = await Promise.all([
    prisma.stockTransfer.findMany({
      where,
      include: {
        items: {
          include: {
            variant: {
              select: { sku: true, stockUnit: true, product: { select: { name: true } } },
            },
          },
        },
        fromLocation: { select: { name: true } },
        toLocation: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.stockTransfer.count({ where }),
  ])

  return ok({ requests, total, page, limit })
}
