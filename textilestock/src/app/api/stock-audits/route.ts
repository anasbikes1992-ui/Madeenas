import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { num } from '@/lib/money'
import { assertLocationAccess, LocationAccessError } from '@/services/stock.service'
import { z } from 'zod'

const createAuditSchema = z.object({
  locationId: z.string().min(1),
  sessionId: z.string().min(1).optional().nullable(),
  note: z.string().max(300).optional().nullable(),
  counts: z
    .array(
      z.object({
        variantId: z.string().min(1),
        detectedQty: z.number().min(0),
      })
    )
    .optional(),
})

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'stock.audit', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const audits = await prisma.stockAudit.findMany({
    take: 50,
    orderBy: { createdAt: 'desc' },
    include: {
      location: { select: { id: true, code: true, name: true, type: true } },
      createdBy: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
      items: {
        include: {
          variant: { include: { product: { select: { name: true } } } },
        },
      },
    },
  })

  return ok({ audits })
}

export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'stock.audit', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = createAuditSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  try {
    assertLocationAccess(user, parsed.data.locationId)
  } catch (err) {
    if (err instanceof LocationAccessError) return fail(err.message, 403, 'FORBIDDEN')
    throw err
  }

  const location = await prisma.location.findUnique({ where: { id: parsed.data.locationId } })
  if (!location || !location.isActive) return fail('Location not found', 404, 'NOT_FOUND')

  const stocks = await prisma.stock.findMany({
    where: { locationId: parsed.data.locationId },
    select: { variantId: true, quantity: true },
  })
  const expectedMap = new Map(stocks.map((s) => [s.variantId, num(s.quantity)]))
  const detectedMap = new Map<string, number>()

  if (parsed.data.sessionId) {
    const rfidSession = await prisma.rfidScanSession.findUnique({
      where: { id: parsed.data.sessionId },
      select: { id: true, locationId: true },
    })
    if (!rfidSession) {
      return fail('RFID scan session not found', 404, 'NOT_FOUND')
    }
    if (rfidSession.locationId !== parsed.data.locationId) {
      return fail('RFID scan session belongs to a different location', 400, 'LOCATION_MISMATCH')
    }
    const rawReads = await prisma.rfidRawRead.findMany({
      where: { sessionId: parsed.data.sessionId },
      select: { epc: true },
    })
    const epcs = rawReads.map((r) => r.epc)
    const tags = await prisma.rfidTag.findMany({
      where: { epc: { in: epcs }, status: 'ACTIVE' },
      select: { variantId: true },
    })
    for (const tag of tags) {
      detectedMap.set(tag.variantId, (detectedMap.get(tag.variantId) ?? 0) + 1)
    }
  }

  for (const c of parsed.data.counts ?? []) {
    detectedMap.set(c.variantId, c.detectedQty)
  }

  const allVariantIds = Array.from(new Set([...expectedMap.keys(), ...detectedMap.keys()]))
  if (allVariantIds.length === 0) {
    return fail('No stock or scanned items to audit at this location', 400, 'EMPTY_AUDIT')
  }

  const auditNo = `AUD-${Date.now()}`
  const audit = await prisma.stockAudit.create({
    data: {
      auditNo,
      locationId: parsed.data.locationId,
      sessionId: parsed.data.sessionId ?? null,
      status: 'IN_PROGRESS',
      note: parsed.data.note ?? null,
      createdById: user.id,
      items: {
        create: allVariantIds.map((variantId) => {
          const expected = expectedMap.get(variantId) ?? 0
          const detected = detectedMap.get(variantId) ?? 0
          return {
            variantId,
            expectedQty: expected,
            detectedQty: detected,
            varianceQty: detected - expected,
          }
        }),
      },
    },
    include: {
      location: { select: { id: true, code: true, name: true } },
      items: {
        include: {
          variant: { include: { product: { select: { name: true } } } },
        },
      },
    },
  })

  return ok({ audit }, 201)
}
