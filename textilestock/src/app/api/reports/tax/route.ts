import { NextRequest } from 'next/server'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { generateTaxReport } from '@/services/sales.service'

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')
  if (!hasPermission(user.role, 'reports.read', user)) return fail('Forbidden', 403, 'FORBIDDEN')

  const { searchParams } = new URL(request.url)
  const now = new Date()
  const startParam = searchParams.get('start')
  const endParam = searchParams.get('end')
  const start = startParam ? new Date(startParam) : new Date(now.getFullYear(), now.getMonth(), 1)
  const end = endParam ? new Date(endParam) : now

  const report = await generateTaxReport(start, end, true)
  return ok({ report })
}
