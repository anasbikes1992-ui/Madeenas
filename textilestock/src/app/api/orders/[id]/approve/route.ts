import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/get-auth-user'
import * as ordersService from '@/services/orders.service'
import { approveOrderSchema } from '@/lib/validation'
import { dispatchOrderNotification } from '@/services/notification-dispatcher.service'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    if (!['ADMIN', 'SUPER_ADMIN', 'MANAGER'].includes(user.role || '')) {
      return NextResponse.json(
        { success: false, error: 'Only admin can approve orders' },
        { status: 403 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const validation = approveOrderSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request data',
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      )
    }

    const { note } = validation.data

    const order = await ordersService.approveOrder(id, user.id, note)

    await dispatchOrderNotification('ORDER_APPROVED', order as any).catch((err) => {
      console.error('[Notification Error]:', err)
    })

    return NextResponse.json({
      success: true,
      data: order,
      message: 'Order approved successfully',
    })
  } catch (error) {
    console.error('[Order Approve Error]:', error)
    const msg = error instanceof Error ? error.message : 'Failed to approve order'
    const status = msg.startsWith('Cannot transition') || msg.startsWith('Cannot approve') ? 409 : 500
    return NextResponse.json({ success: false, error: msg }, { status })
  }
}
