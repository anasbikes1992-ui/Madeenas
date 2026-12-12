import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/get-auth-user'
import * as ordersService from '@/services/orders.service'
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

    const body = await request.json().catch(() => ({}))
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : ''

    if (!reason) {
      return NextResponse.json(
        { success: false, error: 'Cancellation reason is required' },
        { status: 400 }
      )
    }

    const order = await ordersService.getOrderById(id)
    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404 }
      )
    }

    const isAdmin = ['ADMIN', 'SUPER_ADMIN', 'MANAGER'].includes(user.role || '')
    const isOwner =
      ordersService.isOrderOwnedByUser(order, user) && order.status === 'PENDING'

    if (!isAdmin && !isOwner) {
      return NextResponse.json(
        { success: false, error: 'Cannot cancel this order' },
        { status: 403 }
      )
    }

    const cancelledOrder = await ordersService.cancelOrder(id, user.id, reason)

    await dispatchOrderNotification('ORDER_CANCELLED', cancelledOrder as any).catch((err) => {
      console.error('[Notification Error]:', err)
    })

    return NextResponse.json({
      success: true,
      data: cancelledOrder,
      message: 'Order cancelled successfully',
    })
  } catch (error) {
    console.error('[Order Cancel Error]:', error)
    const msg = error instanceof Error ? error.message : 'Failed to cancel order'
    const status = msg.startsWith('Cannot transition') || msg.includes('cannot be cancelled') ? 409 : 500
    return NextResponse.json({ success: false, error: msg }, { status })
  }
}
