import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { assertLocationAccess, LocationAccessError } from '@/services/stock.service'
import { num } from '@/lib/money'
import { z } from 'zod'

const ingestReadsSchema = z.object({
  reads: z
    .array(
      z.object({
        epc: z.string().trim().min(4).max(128),
        rssi: z.number().int().optional().nullable(),
        antenna: z.number().int().optional().nullable(),
      })
    )
    .min(1)
    .max(500),
})

const patchSessionSchema = z.object({
  status: z.enum(['CLOSED', 'COMMITTED']),
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const scanSession = await prisma.rfidScanSession.findUnique({
    where: { id },
    include: {
      transfer: { include: { items: { include: { variant: { include: { product: true } } } } } },
    },
  })
  if (!scanSession) return fail('Scan session not found', 404, 'NOT_FOUND')
  try {
    assertLocationAccess(user, scanSession.locationId)
  } catch (err) {
    if (err instanceof LocationAccessError) return fail(err.message, 403, 'FORBIDDEN')
    throw err
  }
  if (scanSession.status !== 'OPEN') {
    return fail(`Session is ${scanSession.status}; cannot ingest more reads`, 409, 'SESSION_CLOSED')
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = ingestReadsSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  // Deduplicate within batch while keeping highest RSSI & total count
  const batchMap = new Map<string, { rssi: number | null; antenna: number | null; count: number }>()
  for (const r of parsed.data.reads) {
    const epc = r.epc.toUpperCase()
    const prev = batchMap.get(epc)
    if (!prev) {
      batchMap.set(epc, { rssi: r.rssi ?? null, antenna: r.antenna ?? null, count: 1 })
    } else {
      prev.count += 1
      if (r.rssi != null && (prev.rssi == null || r.rssi > prev.rssi)) {
        prev.rssi = r.rssi
      }
    }
  }

  const now = new Date()
  await prisma.$transaction(
    Array.from(batchMap.entries()).map(([epc, info]) =>
      prisma.rfidRawRead.upsert({
        where: { sessionId_epc: { sessionId: id, epc } },
        update: {
          readCount: { increment: info.count },
          lastSeenAt: now,
          ...(info.rssi !== null ? { rssi: info.rssi } : {}),
          ...(info.antenna !== null ? { antenna: info.antenna } : {}),
        },
        create: {
          sessionId: id,
          epc,
          rssi: info.rssi,
          antenna: info.antenna,
          readCount: info.count,
          locationId: scanSession.locationId,
          firstSeenAt: now,
          lastSeenAt: now,
        },
      })
    )
  )

  // Return deduplicated session summary + unknown EPCs + transfer reconciliation if linked
  const allReads = await prisma.rfidRawRead.findMany({
    where: { sessionId: id },
    orderBy: { lastSeenAt: 'desc' },
  })
  const epcs = allReads.map((r) => r.epc)
  const registeredTags = await prisma.rfidTag.findMany({
    where: { epc: { in: epcs } },
    include: { variant: { include: { product: true } } },
  })
  const tagMap = new Map(registeredTags.map((t) => [t.epc, t]))

  const detected: Array<{
    epc: string
    rssi: number | null
    readCount: number
    status: string
    variantId: string
    sku: string
    productName: string
    colorName: string
  }> = []
  const unknownEpcs: string[] = []
  const detectedByVariant = new Map<string, number>()

  for (const r of allReads) {
    const tag = tagMap.get(r.epc)
    if (!tag) {
      unknownEpcs.push(r.epc)
      continue
    }
    detected.push({
      epc: r.epc,
      rssi: r.rssi,
      readCount: r.readCount,
      status: tag.status,
      variantId: tag.variantId,
      sku: tag.variant.sku,
      productName: tag.variant.product.name,
      colorName: tag.variant.colorName,
    })
    if (tag.status === 'ACTIVE') {
      detectedByVariant.set(tag.variantId, (detectedByVariant.get(tag.variantId) ?? 0) + 1)
    }
  }

  let reconciliation: Array<{
    itemId: string
    variantId: string
    sku: string
    productName: string
    expectedQty: number
    detectedQty: number
    missingQty: number
    unexpectedQty: number
  }> | null = null

  if (scanSession.transfer) {
    const expectedIds = new Set(scanSession.transfer.items.map((i) => i.variantId))
    reconciliation = scanSession.transfer.items.map((item) => {
      const expected = num(item.dispatchedQty ?? item.requestedQty)
      const got = detectedByVariant.get(item.variantId) ?? 0
      return {
        itemId: item.id,
        variantId: item.variantId,
        sku: item.variant.sku,
        productName: item.variant.product.name,
        expectedQty: expected,
        detectedQty: got,
        missingQty: Math.max(0, expected - got),
        unexpectedQty: Math.max(0, got - expected),
      }
    })
    for (const [variantId, got] of detectedByVariant.entries()) {
      if (!expectedIds.has(variantId)) {
        const sample = detected.find((d) => d.variantId === variantId)
        reconciliation.push({
          itemId: '',
          variantId,
          sku: sample?.sku ?? variantId,
          productName: sample?.productName ?? 'Unexpected SKU',
          expectedQty: 0,
          detectedQty: got,
          missingQty: 0,
          unexpectedQty: got,
        })
      }
    }
  }

  return ok({
    sessionId: id,
    uniqueEpcs: allReads.length,
    detected,
    unknownEpcs,
    reconciliation,
  })
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = patchSessionSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR')

  const existing = await prisma.rfidScanSession.findUnique({ where: { id } })
  if (!existing) return fail('Scan session not found', 404, 'NOT_FOUND')
  try {
    assertLocationAccess(user, existing.locationId)
  } catch (err) {
    if (err instanceof LocationAccessError) return fail(err.message, 403, 'FORBIDDEN')
    throw err
  }
  if (existing.status === 'COMMITTED') {
    return fail('Committed scan session cannot be modified', 409, 'SESSION_COMMITTED')
  }

  const updated = await prisma.rfidScanSession.update({
    where: { id },
    data: {
      status: parsed.data.status,
      closedAt: new Date(),
    },
  })

  return ok({ session: updated })
}
