import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { logActivity } from '@/lib/audit'
import { z } from 'zod'

const assignTagSchema = z.object({
  epc: z.string().trim().min(4).max(128),
  variantId: z.string().min(1),
  note: z.string().max(300).optional(),
  /// When set, binds this EPC to the oldest unfulfilled PENDING tag for the
  /// same variant + batchRef (from POST /api/rfid/generate) instead of
  /// creating a brand-new ACTIVE tag, so GRN qty stays tallied against
  /// scans. Falls back to a plain create if no pending tag matches.
  batchRef: z.string().trim().max(80).optional(),
})

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const { searchParams } = new URL(request.url)
  const epc = searchParams.get('epc')?.trim()
  const epcsParam = searchParams.get('epcs')?.trim()
  const variantId = searchParams.get('variantId')?.trim()
  const status = searchParams.get('status')?.trim()
  const batchRef = searchParams.get('batchRef')?.trim()

  const where: Record<string, unknown> = {}
  if (epc) {
    where.epc = epc.toUpperCase()
  } else if (epcsParam) {
    const list = epcsParam.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
    where.epc = { in: list }
  }
  if (variantId) where.variantId = variantId
  if (status) where.status = status
  if (batchRef) where.batchRef = batchRef

  const tags = await prisma.rfidTag.findMany({
    where,
    take: 200,
    orderBy: { assignedAt: 'desc' },
    include: {
      variant: {
        include: {
          product: { select: { id: true, name: true, category: { select: { name: true } } } },
        },
      },
      assignedBy: { select: { id: true, name: true } },
    },
  })

  return ok({ tags })
}

export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.manage', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = assignTagSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  const epc = parsed.data.epc.toUpperCase()
  const { variantId, note, batchRef } = parsed.data

  const [existingTag, variant] = await Promise.all([
    prisma.rfidTag.findUnique({ where: { epc } }),
    prisma.productVariant.findUnique({ where: { id: variantId }, include: { product: true } }),
  ])

  if (!variant || !variant.isActive) {
    return fail('Product variant not found or inactive', 404, 'NOT_FOUND')
  }

  if (existingTag) {
    return fail(
      `EPC ${epc} is already registered (status: ${existingTag.status}). Retire or replace it first.`,
      409,
      'DUPLICATE_EPC'
    )
  }

  const pendingTag = batchRef
    ? await prisma.rfidTag.findFirst({
        where: { batchRef, variantId, status: 'PENDING' },
        orderBy: { assignedAt: 'asc' },
      })
    : null

  // A batchRef with no PENDING tag left for this variant means either every
  // pre-generated tag for it is already scanned, or this scan is for ad-hoc
  // (non-GRN) tagging. Only the former should be rejected — silently
  // creating an extra ACTIVE tag there would inflate the GRN tally beyond
  // what was actually generated.
  if (batchRef && !pendingTag) {
    const batchHasTags = await prisma.rfidTag.count({ where: { batchRef, variantId } })
    if (batchHasTags > 0) {
      return fail(
        `Batch ${batchRef} has no unfulfilled tags left for this variant — generate more tags before scanning another unit.`,
        409,
        'BATCH_QUOTA_EXCEEDED'
      )
    }
  }

  const tag = pendingTag
    ? await prisma.rfidTag.update({
        where: { id: pendingTag.id },
        data: {
          epc,
          status: 'ACTIVE',
          assignedById: user.id,
          assignedAt: new Date(),
          note: note ?? pendingTag.note,
        },
        include: { variant: { include: { product: true } } },
      })
    : await prisma.rfidTag.create({
        data: {
          epc,
          variantId,
          status: 'ACTIVE',
          batchRef: batchRef ?? null,
          assignedById: user.id,
          note: note ?? null,
        },
        include: {
          variant: { include: { product: true } },
        },
      })

  await logActivity({
    userId: user.id,
    action: 'RFID_TAG_ASSIGN',
    entity: 'RfidTag',
    entityId: tag.id,
    details: pendingTag
      ? `Bound EPC ${epc} to pending tag for SKU ${variant.sku} (${variant.product.name}), batch ${batchRef}`
      : `Assigned EPC ${epc} to SKU ${variant.sku} (${variant.product.name})`,
  })

  return ok({ tag, fulfilledPending: Boolean(pendingTag) }, 201)
}
