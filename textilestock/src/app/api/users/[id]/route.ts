import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { auth } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const actorRole = session.user.role as string
  if (!hasPermission(actorRole, 'users.manage', session?.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const targetUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  })
  if (!targetUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Non-SUPER_ADMIN actors cannot modify ADMIN or SUPER_ADMIN accounts
  if (actorRole !== 'SUPER_ADMIN' && ['SUPER_ADMIN', 'ADMIN'].includes(targetUser.role)) {
    return NextResponse.json(
      { error: 'Only Super Admins can modify Admin accounts' },
      { status: 403 }
    )
  }

  const body = await request.json()

  // Non-SUPER_ADMIN actors cannot promote anyone to ADMIN or SUPER_ADMIN
  if (actorRole !== 'SUPER_ADMIN' && body.role && ['SUPER_ADMIN', 'ADMIN'].includes(body.role)) {
    return NextResponse.json({ error: 'Admins cannot assign this role' }, { status: 403 })
  }

  // Prevent self-deactivation
  if (id === session.user.id && body.isActive === false) {
    return NextResponse.json({ error: 'Cannot deactivate your own account' }, { status: 400 })
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(body.name && { name: body.name }),
      ...(body.role && { role: body.role }),
      ...(body.locationId !== undefined && { locationId: body.locationId || null }),
      ...(body.isActive !== undefined && { isActive: Boolean(body.isActive) }),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      locationId: true,
      location: true,
      createdAt: true,
    },
  })
  return NextResponse.json(updated)
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const actorRole = session.user.role as string
  if (!hasPermission(actorRole, 'users.manage', session?.user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params

  if (id === session.user.id) {
    return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 })
  }

  const targetUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true },
  })
  if (!targetUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  if (actorRole !== 'SUPER_ADMIN' && ['SUPER_ADMIN', 'ADMIN'].includes(targetUser.role)) {
    return NextResponse.json(
      { error: 'Only Super Admins can deactivate Admin accounts' },
      { status: 403 }
    )
  }

  const updated = await prisma.user.update({
    where: { id },
    data: { isActive: false },
    select: { id: true, isActive: true },
  })
  return NextResponse.json(updated)
}
