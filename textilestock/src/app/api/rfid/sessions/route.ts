import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { assertLocationAccess, LocationAccessError } from '@/services/stock.service'
import { z } from 'zod'

const createSessionSchema = z.object({
  purpose: z.enum(['TAGGING', 'DISPATCH', 'RECEIVE', 'AUDIT']),
  locationId: z.string().min(1),
  transferId: z.string().min(1).optional().nullable(),
  purchaseOrderId: z.string().min(1).optional().nullable(),
  gateId: z.string().min(1).optional().nullable(),
  readerDeviceId: z.string().max(120).optional().nullable(),
  note: z.string().max(300).optional().nullable(),
})

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const sessions = await prisma.rfidScanSession.findMany({
    take: 50,
    orderBy: { startedAt: 'desc' },
    include: {
      location: { select: { id: true, code: true, name: true, type: true } },
      transfer: { select: { id: true, transferNo: true, status: true } },
      purchaseOrder: { select: { id: true, poNumber: true, status: true, containerRef: true } },
      gate: { select: { id: true, name: true, doorType: true } },
      startedBy: { select: { id: true, name: true } },
      _count: { select: { reads: true, exceptions: true } },
    },
  })

  return ok({ sessions })
}

export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = createSessionSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  try {
    assertLocationAccess(user, parsed.data.locationId)
  } catch (err) {
    if (err instanceof LocationAccessError) return fail(err.message, 403, 'FORBIDDEN')
    throw err
  }

  const location = await prisma.location.findUnique({ where: { id: parsed.data.locationId } })
  if (!location || !location.isActive) return fail('Location not found', 404, 'NOT_FOUND')

  const sessionRecord = await prisma.rfidScanSession.create({
    data: {
      purpose: parsed.data.purpose,
      locationId: parsed.data.locationId,
      transferId: parsed.data.transferId ?? null,
      purchaseOrderId: parsed.data.purchaseOrderId ?? null,
      gateId: parsed.data.gateId ?? null,
      readerDeviceId: parsed.data.readerDeviceId ?? null,
      startedById: user.id,
      note: parsed.data.note ?? null,
    },
    include: {
      location: { select: { id: true, code: true, name: true, type: true } },
      transfer: { select: { id: true, transferNo: true, status: true } },
      purchaseOrder: { select: { id: true, poNumber: true, status: true, containerRef: true } },
      gate: { select: { id: true, name: true, doorType: true } },
    },
  })

  return ok({ session: sessionRecord }, 201)
}
