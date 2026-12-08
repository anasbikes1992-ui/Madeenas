import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { z } from 'zod'

const patchTagSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('retire'),
    status: z.enum(['RETIRED', 'LOST', 'DAMAGED']).default('RETIRED'),
    reason: z.string().trim().min(2).max(300),
  }),
  z.object({
    action: z.literal('replace'),
    newEpc: z.string().trim().min(4).max(128),
    reason: z.string().trim().min(2).max(300),
  }),
])

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.manage', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = patchTagSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  const existing = await prisma.rfidTag.findUnique({ where: { id } })
  if (!existing) return fail('RFID tag not found', 404, 'NOT_FOUND')

  if (parsed.data.action === 'retire') {
    const { status, reason } = parsed.data
    const updated = await prisma.$transaction(async (tx) => {
      const tag = await tx.rfidTag.update({
        where: { id },
        data: {
          status,
          retiredAt: new Date(),
          retireReason: reason,
        },
      })
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'RFID_TAG_RETIRE',
          entity: 'RfidTag',
          entityId: id,
          details: `Marked EPC ${existing.epc} as ${status}: ${reason}`,
        },
      })
      return tag
    })
    return ok({ tag: updated })
  }

  const newEpc = parsed.data.newEpc.toUpperCase()
  const conflict = await prisma.rfidTag.findUnique({ where: { epc: newEpc } })
  if (conflict) {
    return fail(`Replacement EPC ${newEpc} already exists`, 409, 'DUPLICATE_EPC')
  }

  const result = await prisma.$transaction(async (tx) => {
    const replacement = await tx.rfidTag.create({
      data: {
        epc: newEpc,
        variantId: existing.variantId,
        status: 'ACTIVE',
        assignedById: user.id,
        note: `Replaced tag ${existing.epc}`,
      },
    })
    const retired = await tx.rfidTag.update({
      where: { id },
      data: {
        status: 'RETIRED',
        retiredAt: new Date(),
        retireReason: parsed.data.reason,
        replacedByTagId: replacement.id,
      },
    })
    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: 'RFID_TAG_REPLACE',
        entity: 'RfidTag',
        entityId: replacement.id,
        details: `Replaced EPC ${existing.epc} with ${newEpc}: ${parsed.data.reason}`,
      },
    })
    return { retired, replacement }
  })

  return ok(result)
}
