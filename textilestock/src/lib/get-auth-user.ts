import type { NextRequest } from 'next/server'
import { auth } from './auth'
import { verifyMobileToken } from './mobile-auth'
import { prisma } from './db'

export interface AuthUser {
  id: string
  role: string
  email?: string
  locationId?: string | null
}

/**
 * Resolves the authenticated user from either:
 * 1. A NextAuth session cookie (web users)
 * 2. A mobile JWT Bearer token (mobile app users, verified against active DB user)
 */
export async function getAuthUser(request: NextRequest): Promise<AuthUser | null> {
  const session = await auth()
  if (session?.user?.id) {
    return {
      id: session.user.id,
      role: session.user.role ?? '',
      email: session.user.email ?? undefined,
      locationId: (session.user as { locationId?: string | null }).locationId ?? null,
    }
  }

  const authHeader = request.headers.get('authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) return null

  try {
    const mobileUser = await verifyMobileToken(token)
    if (!mobileUser.sub) return null
    const dbUser = await prisma.user.findUnique({
      where: { id: mobileUser.sub },
      select: { id: true, role: true, email: true, locationId: true, isActive: true },
    })
    if (!dbUser || !dbUser.isActive) return null
    return {
      id: dbUser.id,
      role: dbUser.role ?? '',
      email: dbUser.email,
      locationId: dbUser.locationId,
    }
  } catch {
    return null
  }
}
