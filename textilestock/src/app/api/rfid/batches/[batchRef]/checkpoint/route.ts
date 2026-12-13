import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'

/**
 * Internal-only checkpoint summary for a GRN tag batch — what security or
 * the warehouse counter checks against when goods generated/tagged under
 * this batchRef move out internally. Not shown to customers.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ batchRef: string }> }
) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const { batchRef } = await params
  if (!batchRef) return fail('batchRef is required', 400, 'BAD_REQUEST')

  const tags = await prisma.rfidTag.findMany({
    where: { batchRef },
    include: {
      variant: { include: { product: { select: { name: true } } } },
      assignedBy: { select: { name: true } },
    },
    orderBy: { assignedAt: 'asc' },
  })

  if (tags.length === 0) return fail('No tags found for this batch', 404, 'NOT_FOUND')

  const byVariant = new Map<
    string,
    { sku: string; productName: string; generated: number; scanned: number }
  >()
  const staff = new Set<string>()
  let generatedAt = tags[0].assignedAt
  let lastScanAt: Date | null = null

  for (const tag of tags) {
    const entry = byVariant.get(tag.variantId) ?? {
      sku: tag.variant.sku,
      productName: tag.variant.product.name,
      generated: 0,
      scanned: 0,
    }
    entry.generated += 1
    if (tag.status !== 'PENDING') {
      entry.scanned += 1
      if (!lastScanAt || tag.assignedAt > lastScanAt) lastScanAt = tag.assignedAt
    }
    if (tag.assignedAt < generatedAt) generatedAt = tag.assignedAt
    if (tag.assignedBy?.name) staff.add(tag.assignedBy.name)
    byVariant.set(tag.variantId, entry)
  }

  const variants = Array.from(byVariant.values())
  const totalGenerated = variants.reduce((sum, v) => sum + v.generated, 0)
  const totalScanned = variants.reduce((sum, v) => sum + v.scanned, 0)

  return ok({
    batchRef,
    generatedAt,
    lastScanAt,
    staff: Array.from(staff),
    variants,
    totalGenerated,
    totalScanned,
    fullyTallied: totalGenerated > 0 && totalGenerated === totalScanned,
  })
}
