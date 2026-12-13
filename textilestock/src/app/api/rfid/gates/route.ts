import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { z } from 'zod'

const antennaZoneMapSchema = z.object({
  outerAntennas: z.array(z.number().int()).min(1),
  innerAntennas: z.array(z.number().int()).min(1),
})

const createGateSchema = z.object({
  locationId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  doorType: z.enum(['MAIN_BAY', 'SIDE', 'INTERNAL']).default('SIDE'),
  doorWidthM: z.number().positive().max(20).optional().nullable(),
  readerDeviceId: z.string().max(120).optional().nullable(),
  antennaZoneMap: antennaZoneMapSchema.optional().nullable(),
  alarmEnabled: z.boolean().optional(),
})

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const gates = await prisma.rfidGate.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
    include: {
      location: { select: { id: true, code: true, name: true, type: true } },
      _count: { select: { sessions: true } },
    },
  })

  return ok({ gates })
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

  const parsed = createGateSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  const location = await prisma.location.findUnique({ where: { id: parsed.data.locationId } })
  if (!location) return fail('Location not found', 404, 'NOT_FOUND')

  const gate = await prisma.rfidGate.create({
    data: {
      locationId: parsed.data.locationId,
      name: parsed.data.name,
      doorType: parsed.data.doorType,
      doorWidthM: parsed.data.doorWidthM ?? null,
      readerDeviceId: parsed.data.readerDeviceId ?? null,
      antennaZoneMap: parsed.data.antennaZoneMap ?? undefined,
      alarmEnabled: parsed.data.alarmEnabled ?? false,
    },
    include: {
      location: { select: { id: true, code: true, name: true, type: true } },
    },
  })

  return ok({ gate }, 201)
}
