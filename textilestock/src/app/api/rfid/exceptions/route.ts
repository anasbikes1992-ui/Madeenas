import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'rfid.scan', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const { searchParams } = new URL(request.url)
  const includeResolved = searchParams.get('includeResolved') === 'true'

  const exceptions = await prisma.rfidExceptionAlert.findMany({
    where: includeResolved ? {} : { resolvedAt: null },
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: {
      session: {
        select: {
          id: true,
          purpose: true,
          location: { select: { id: true, code: true, name: true } },
          gate: { select: { id: true, name: true } },
          transfer: { select: { id: true, transferNo: true } },
          purchaseOrder: { select: { id: true, poNumber: true, containerRef: true } },
        },
      },
      resolvedBy: { select: { id: true, name: true } },
    },
  })

  return ok({ exceptions })
}
