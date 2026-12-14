import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { logActivity, createNotification } from '@/lib/audit'
import { z } from 'zod'

const receiveSchema = z.object({
  locationId: z.string().min(1),
})

/**
 * Posts the scanned quantity of a GRN RFID batch into warehouse stock.
 * RFID tag generation/scanning only tags assets (RfidTag has no quantity or
 * location) — this is the step that actually moves the scanned count into
 * Stock, one StockIn line per variant in the batch. Idempotent per batchRef.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ batchRef: string }> }
) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.manage', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const { batchRef } = await params
  if (!batchRef) return fail('batchRef is required', 400, 'BAD_REQUEST')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = receiveSchema.safeParse(body)
  if (!parsed.success) return fail('locationId is required', 400, 'VALIDATION_ERROR')
  const { locationId } = parsed.data

  const [location, existingReceipt, tags] = await Promise.all([
    prisma.location.findUnique({ where: { id: locationId } }),
    prisma.stockIn.findFirst({ where: { batchNumber: batchRef } }),
    prisma.rfidTag.findMany({
      where: { batchRef, status: 'ACTIVE' },
      include: { variant: true },
    }),
  ])

  if (!location || !location.isActive) return fail('Location not found', 404, 'NOT_FOUND')
  if (existingReceipt) return fail('This batch has already been received into stock', 409, 'ALREADY_RECEIVED')
  if (tags.length === 0) return fail('No scanned tags found for this batch', 404, 'NOT_FOUND')

  const byVariant = new Map<string, { variant: (typeof tags)[number]['variant']; qty: number }>()
  for (const tag of tags) {
    const entry = byVariant.get(tag.variantId) ?? { variant: tag.variant, qty: 0 }
    entry.qty += 1
    byVariant.set(tag.variantId, entry)
  }
  const lines = Array.from(byVariant.values())

  const stockIns = await prisma.$transaction(async (tx) => {
    const created = await Promise.all(
      lines.map((line) =>
        tx.stockIn.create({
          data: {
            variantId: line.variant.id,
            locationId,
            receivedQty: line.qty,
            receivedUnit: line.variant.stockUnit,
            conversionFactor: 1,
            quantityAddedToStock: line.qty,
            batchNumber: batchRef,
            note: 'RFID GRN checkpoint receive',
            receivedBy: user.id,
          },
        })
      )
    )

    await Promise.all(
      lines.map((line) =>
        tx.stock.upsert({
          where: { variantId_locationId: { variantId: line.variant.id, locationId } },
          create: { variantId: line.variant.id, locationId, quantity: line.qty },
          update: { quantity: { increment: line.qty } },
        })
      )
    )

    return created
  })

  await logActivity({
    userId: user.id,
    action: 'STOCK_IN',
    entity: 'StockIn',
    entityId: stockIns[0]?.id,
    details: `Received RFID GRN batch ${batchRef} (${lines.length} line(s)) into ${location.name}`,
  })

  await createNotification({
    role: 'ADMIN',
    title: 'RFID GRN Received 📦',
    message: `Batch ${batchRef} (${lines.length} variant(s)) received into ${location.name}.`,
    type: 'SUCCESS',
    link: '/admin/inventory',
  })

  return ok({ batchRef, locationId, lines: lines.length, stockIns }, 201)
}
