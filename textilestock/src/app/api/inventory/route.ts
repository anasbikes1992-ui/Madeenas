import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getApiUser } from '@/lib/api-auth'
import { logActivity } from '@/lib/audit'
import { hasPermission } from '@/lib/permissions'
import { num } from '@/lib/money'
import { StockService } from '@/services/stock.service'

/**
 * GET /api/inventory
 * Get all products below their low stock threshold
 */
export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!hasPermission(user.role, 'inventory.read', user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const allStocks = await prisma.stock.findMany({
      include: {
        variant: {
          include: { product: { include: { category: true } } },
        },
        location: true,
      },
    })

    const lowStockItems = allStocks
      .filter((s) => num(s.quantity) < num(s.variant.lowStockAt, 10))
      .sort((a, b) => num(a.quantity) - num(b.quantity))

    return NextResponse.json({
      lowStockCount: lowStockItems.length,
      items: lowStockItems.map((item) => {
        const quantity = num(item.quantity)
        const threshold = num(item.variant.lowStockAt)
        return {
          id: item.id,
          product: {
            id: item.variant.product.id,
            name: item.variant.product.name + ' - ' + item.variant.colorName,
            sku: item.variant.sku,
            category: item.variant.product.category.name,
          },
          location: item.location.name,
          currentQuantity: quantity,
          lowStockThreshold: threshold,
          status: quantity === 0 ? 'STOCKOUT' : quantity < threshold / 2 ? 'CRITICAL' : 'LOW',
        }
      }),
    })
  } catch (error) {
    console.error('Low stock query error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch low stock items', details: String(error) },
      { status: 500 }
    )
  }
}

/**
 * POST /api/inventory
 * Create a reorder stock-in record for low stock items
 */
export async function POST(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!hasPermission(user.role, 'inventory.reorder', user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { variantId, locationId, supplierId } = body
    const reorderQuantity = Number(body.reorderQuantity)

    if (!variantId || !locationId || !(reorderQuantity > 0 && Number.isFinite(reorderQuantity))) {
      return NextResponse.json(
        { error: 'variantId, locationId, and a positive reorderQuantity are required' },
        { status: 400 }
      )
    }

    const [variant, location] = await Promise.all([
      prisma.productVariant.findUnique({
        where: { id: variantId },
        include: { product: true },
      }),
      prisma.location.findUnique({
        where: { id: locationId },
      }),
    ])

    if (!variant) {
      return NextResponse.json({ error: 'Variant not found' }, { status: 404 })
    }
    if (!location) {
      return NextResponse.json({ error: 'Location not found' }, { status: 404 })
    }

    const reorderRecord = await prisma.$transaction(async (tx) => {
      const created = await tx.stockIn.create({
        data: {
          variantId,
          locationId,
          receivedUnit: variant.stockUnit,
          receivedQty: reorderQuantity,
          conversionFactor: 1,
          quantityAddedToStock: reorderQuantity,
          costPrice: variant.costPrice,
          receivedBy: user.id,
          note: `Auto-reorder from low stock alert. Threshold: ${variant.lowStockAt}`,
          supplierId: supplierId || null,
        },
        include: {
          variant: { include: { product: true } },
          location: true,
          user: true,
        },
      })

      await StockService.incrementUpsert(tx, {
        variantId,
        locationId,
        quantity: reorderQuantity,
        actorId: user.id,
        action: 'INVENTORY_REORDER',
        entity: 'StockIn',
        entityId: created.id,
        details: `Auto-reorder: +${reorderQuantity} ${variant.stockUnit} at ${location.name}`,
      })

      return created
    })

    await logActivity({
      userId: user.id,
      action: 'REORDER',
      entity: 'ProductVariant',
      entityId: variantId,
      details: `Auto-reorder created: ${reorderQuantity} units for ${variant.product.name} (${variant.colorName}) at ${location.name}`,
    })

    return NextResponse.json({
      success: true,
      reorderRecord: {
        id: reorderRecord.id,
        productName: reorderRecord.variant.product.name + ' (' + reorderRecord.variant.colorName + ')',
        quantity: reorderRecord.quantityAddedToStock,
        location: reorderRecord.location.name,
        createdAt: reorderRecord.createdAt,
      },
    })
  } catch (error) {
    console.error('Reorder creation error:', error)
    return NextResponse.json(
      { error: 'Failed to create reorder', details: String(error) },
      { status: 500 }
    )
  }
}
