import type { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { getMobileUser } from '@/lib/get-mobile-user'

export interface UnifiedSessionUser {
  id: string
  role: string
  locationId: string | null
  useCustomPermissions?: boolean
  permissions?: string[]
}

/**
 * Resolve authenticated staff user from either NextAuth web session or mobile Bearer JWT.
 */
export async function getApiUser(request: NextRequest): Promise<UnifiedSessionUser | null> {
  const mobileUser = await getMobileUser(request)
  if (mobileUser?.sub) {
    return {
      id: mobileUser.sub,
      role: mobileUser.role ?? '',
      locationId: mobileUser.locationId ?? null,
    }
  }

  const session = await auth()
  if (session?.user?.id) {
    return {
      id: session.user.id,
      role: (session.user.role as string) ?? '',
      locationId: (session.user as { locationId?: string | null }).locationId ?? null,
      useCustomPermissions: (session.user as { useCustomPermissions?: boolean }).useCustomPermissions,
      permissions: (session.user as { permissions?: string[] }).permissions,
    }
  }

  return null
}
