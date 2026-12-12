import type { NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { getMobileUser } from '@/lib/get-mobile-user'
import { prisma } from '@/lib/db'

export interface UnifiedSessionUser {
  id: string
  role: string
  locationId: string | null
  useCustomPermissions?: boolean
  permissions?: string[]
}

/**
 * Resolve authenticated staff user from either NextAuth web session or mobile Bearer JWT.
 * Verifies account active status and loads live custom permissions for mobile JWT tokens.
 */
export async function getApiUser(request: NextRequest): Promise<UnifiedSessionUser | null> {
  const mobileUser = await getMobileUser(request)
  if (mobileUser?.sub) {
    const dbUser = await prisma.user.findUnique({
      where: { id: mobileUser.sub },
      select: {
        id: true,
        role: true,
        locationId: true,
        isActive: true,
        useCustomPermissions: true,
        permissions: true,
      },
    })
    if (!dbUser || !dbUser.isActive) {
      return null
    }
    return {
      id: dbUser.id,
      role: dbUser.role ?? '',
      locationId: dbUser.locationId ?? null,
      useCustomPermissions: dbUser.useCustomPermissions,
      permissions: dbUser.permissions,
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
