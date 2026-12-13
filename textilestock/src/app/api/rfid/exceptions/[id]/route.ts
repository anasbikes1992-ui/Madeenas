import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { z } from 'zod'

const resolveSchema = z.object({
  note: z.string().max(300).optional().nullable(),
})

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
    body = {}
  }
  const parsed = resolveSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR', parsed.error.flatten())

  const existing = await prisma.rfidExceptionAlert.findUnique({ where: { id } })
  if (!existing) return fail('Exception not found', 404, 'NOT_FOUND')
  if (existing.resolvedAt) return fail('Exception already resolved', 409, 'ALREADY_RESOLVED')

  const updated = await prisma.rfidExceptionAlert.update({
    where: { id },
    data: {
      resolvedAt: new Date(),
      resolvedById: user.id,
      note: parsed.data.note ?? existing.note,
    },
  })

  return ok({ exception: updated })
}
