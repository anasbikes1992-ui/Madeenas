import { NextRequest, NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/get-auth-user'
import * as cartService from '@/services/cart.service'
import { updateCartItemSchema } from '@/lib/validation'

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    if (user.role !== 'CUSTOMER') {
      return NextResponse.json(
        { success: false, error: 'Only customers can use shopping cart' },
        { status: 403 }
      )
    }

    const body = await request.json()
    const quantitySchema = updateCartItemSchema.pick({ quantity: true })
    const validation = quantitySchema.safeParse(body)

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

    const { quantity } = validation.data

    const cartWithTotals = await cartService.updateCartItem({
      customerId: user.id,
      cartItemId: id,
      quantity,
    })

    return NextResponse.json({
      success: true,
      data: cartWithTotals,
      message: 'Cart item updated',
    })
  } catch (error) {
    console.error('[Cart Item PUT Error]:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update cart item',
      },
      { status: 400 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getAuthUser(request)
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    if (user.role !== 'CUSTOMER') {
      return NextResponse.json(
        { success: false, error: 'Only customers can use shopping cart' },
        { status: 403 }
      )
    }

    const cartWithTotals = await cartService.removeFromCart({
      customerId: user.id,
      cartItemId: id,
    })

    return NextResponse.json({
      success: true,
      data: cartWithTotals,
      message: 'Item removed from cart',
    })
  } catch (error) {
    console.error('[Cart Item DELETE Error]:', error)
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to remove cart item',
      },
      { status: 400 }
    )
  }
}
