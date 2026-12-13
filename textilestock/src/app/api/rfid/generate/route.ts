import { NextRequest } from 'next/server'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { logActivity } from '@/lib/audit'
import { z } from 'zod'

const generateSchema = z.object({
  variantId: z.string().min(1),
  qty: z.number().int().min(1).max(500),
  batchRef: z.string().trim().min(1).max(80),
  note: z.string().max(300).optional(),
})

/**
 * Pre-generates PENDING tag placeholders for a GRN batch/packing list before
 * physical stickers are scanned. Scanning later binds a real EPC to the
 * oldest unfulfilled PENDING tag for the same variant + batchRef (see
 * POST /api/rfid/tags), so stock-in quantity and sticker count stay in
 * lockstep without requiring the EPCs to exist up front.
 */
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

  const parsed = generateSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  const { variantId, qty, batchRef, note } = parsed.data

  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true },
  })
  if (!variant || !variant.isActive) {
    return fail('Product variant not found or inactive', 404, 'NOT_FOUND')
  }

  const tags = await prisma.$transaction(
    Array.from({ length: qty }, () =>
      prisma.rfidTag.create({
        data: {
          epc: `PENDING-${randomUUID()}`,
          variantId,
          status: 'PENDING',
          batchRef,
          assignedById: user.id,
          note: note ?? null,
        },
      })
    )
  )

  await logActivity({
    userId: user.id,
    action: 'RFID_TAGS_GENERATE',
    entity: 'RfidTag',
    entityId: batchRef,
    details: `Generated ${qty} pending tag(s) for SKU ${variant.sku} (${variant.product.name}), batch ${batchRef}`,
  })

  return ok({ batchRef, variantId, generated: tags.length, tags }, 201)
}

/**
 * Tally for a batch: how many placeholders were generated vs how many have
 * been bound to a real scanned EPC, grouped by variant.
 */
export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const batchRef = new URL(request.url).searchParams.get('batchRef')?.trim()
  if (!batchRef) return fail('batchRef is required', 400, 'BAD_REQUEST')

  const tags = await prisma.rfidTag.findMany({
    where: { batchRef },
    include: {
      variant: {
        include: { product: { select: { id: true, name: true } } },
      },
    },
    orderBy: { assignedAt: 'asc' },
  })

  const byVariant = new Map<
    string,
    { variantId: string; sku: string; productName: string; generated: number; scanned: number }
  >()
  for (const tag of tags) {
    const entry = byVariant.get(tag.variantId) ?? {
      variantId: tag.variantId,
      sku: tag.variant.sku,
      productName: tag.variant.product.name,
      generated: 0,
      scanned: 0,
    }
    entry.generated += 1
    if (tag.status !== 'PENDING') entry.scanned += 1
    byVariant.set(tag.variantId, entry)
  }

  const variants = Array.from(byVariant.values())
  const totalGenerated = variants.reduce((sum, v) => sum + v.generated, 0)
  const totalScanned = variants.reduce((sum, v) => sum + v.scanned, 0)

  return ok({
    batchRef,
    variants,
    totalGenerated,
    totalScanned,
    fullyTallied: totalGenerated > 0 && totalGenerated === totalScanned,
  })
}
