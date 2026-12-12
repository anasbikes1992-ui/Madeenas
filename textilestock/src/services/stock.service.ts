import { PrismaClient, type Prisma } from '@prisma/client'
import { num } from '@/lib/money'

export class InsufficientStockError extends Error {
  constructor(
    public readonly variantId: string,
    public readonly locationId: string,
    public readonly available: number,
    public readonly requested: number
  ) {
    super(`Insufficient stock for variant ${variantId}: available ${available}, requested ${requested}`)
    this.name = 'InsufficientStockError'
  }
}

export class LocationAccessError extends Error {
  constructor(message = 'User is not authorized for this location') {
    super(message)
    this.name = 'LocationAccessError'
  }
}

/**
 * Verify that non-admin users only mutate stock at their assigned location.
 */
export function assertLocationAccess(
  user: { role?: string | null; locationId?: string | null },
  targetLocationId: string
): void {
  const role = (user.role ?? '').toUpperCase()
  if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MANAGER') {
    return
  }
  if (!user.locationId || user.locationId !== targetLocationId) {
    throw new LocationAccessError(`Access denied for location ${targetLocationId}`)
  }
}

/**
 * Centralized transactional stock mutations so all inventory writes share
 * atomic guards and consistent AuditLog records.
 */
export const StockService = {
  async decrementGuarded(
    tx: Prisma.TransactionClient,
    params: {
      variantId: string
      locationId: string
      quantity: number
      actorId: string
      action: string
      entity: string
      entityId: string
      details?: string
    }
  ): Promise<{ previousQty: number; newQty: number }> {
    if (!(params.quantity > 0 && Number.isFinite(params.quantity))) {
      throw new Error('Stock decrement quantity must be a positive finite number')
    }
    const current = await tx.stock.findUnique({
      where: { variantId_locationId: { variantId: params.variantId, locationId: params.locationId } },
    })
    const prev = num(current?.quantity)

    const updated = await tx.stock.updateMany({
      where: {
        variantId: params.variantId,
        locationId: params.locationId,
        quantity: { gte: params.quantity },
      },
      data: { quantity: { decrement: params.quantity } },
    })

    if (updated.count === 0) {
      throw new InsufficientStockError(params.variantId, params.locationId, prev, params.quantity)
    }

    const newQty = prev - params.quantity
    await tx.auditLog.create({
      data: {
        userId: params.actorId,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        details: params.details ?? `Decremented ${params.quantity} (${prev} -> ${newQty}) at ${params.locationId}`,
      },
    })

    return { previousQty: prev, newQty }
  },

  async incrementUpsert(
    tx: Prisma.TransactionClient,
    params: {
      variantId: string
      locationId: string
      quantity: number
      actorId: string
      action: string
      entity: string
      entityId: string
      details?: string
    }
  ): Promise<{ previousQty: number; newQty: number }> {
    if (!(params.quantity > 0 && Number.isFinite(params.quantity))) {
      throw new Error('Stock increment quantity must be a positive finite number')
    }
    const current = await tx.stock.findUnique({
      where: { variantId_locationId: { variantId: params.variantId, locationId: params.locationId } },
    })
    const prev = num(current?.quantity)

    await tx.stock.upsert({
      where: { variantId_locationId: { variantId: params.variantId, locationId: params.locationId } },
      update: { quantity: { increment: params.quantity } },
      create: {
        variantId: params.variantId,
        locationId: params.locationId,
        quantity: params.quantity,
      },
    })

    const newQty = prev + params.quantity
    await tx.auditLog.create({
      data: {
        userId: params.actorId,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        details: params.details ?? `Incremented ${params.quantity} (${prev} -> ${newQty}) at ${params.locationId}`,
      },
    })

    return { previousQty: prev, newQty }
  },

  /**
   * Audit-grade drift check comparing `Stock.quantity` against sum of
   * StockIn + StockAdjustment + TransfersIn - TransfersOut - SaleItems.
   */
  async reconcileStockDrift(
    db: PrismaClient,
    locationId?: string
  ): Promise<Array<{ variantId: string; locationId: string; onHand: number; expected: number; drift: number }>> {
    const whereLoc = locationId ? { locationId } : {}
    const [stocks, stockIns, adjustments, transfersIn, transfersOut, sales] = await Promise.all([
      db.stock.findMany({ where: whereLoc, select: { variantId: true, locationId: true, quantity: true } }),
      db.stockIn.groupBy({ by: ['variantId', 'locationId'], where: whereLoc, _sum: { quantityAddedToStock: true } }),
      db.stockAdjustment.groupBy({ by: ['variantId', 'locationId'], where: whereLoc, _sum: { delta: true } }),
      db.stockTransferItem.findMany({
        where: {
          receivedQty: { not: null },
          transfer: { ...(locationId ? { toLocationId: locationId } : {}), status: { in: ['RECEIVED', 'DISPUTED', 'PARTIAL_RECEIVED'] } },
        },
        select: { variantId: true, receivedQty: true, transfer: { select: { toLocationId: true } } },
      }),
      db.stockTransferItem.findMany({
        where: {
          dispatchedQty: { not: null },
          transfer: { ...(locationId ? { fromLocationId: locationId } : {}), status: { in: ['DISPATCHED', 'IN_TRANSIT', 'RECEIVED', 'DISPUTED', 'PARTIAL_RECEIVED'] } },
        },
        select: { variantId: true, dispatchedQty: true, transfer: { select: { fromLocationId: true } } },
      }),
      db.saleItem.findMany({
        where: {
          sale: {
            deletedAt: null,
            ...(locationId ? { locationId } : {}),
          },
        },
        select: { variantId: true, stockQtyDeducted: true, sale: { select: { locationId: true } } },
      }),
    ])

    const expectedMap = new Map<string, number>()
    const add = (vId: string, lId: string, delta: number) => {
      const k = `${vId}::${lId}`
      expectedMap.set(k, (expectedMap.get(k) ?? 0) + delta)
    }

    for (const s of stockIns) add(s.variantId, s.locationId, num(s._sum.quantityAddedToStock))
    for (const a of adjustments) add(a.variantId, a.locationId, num(a._sum.delta))
    for (const t of transfersIn) add(t.variantId, t.transfer.toLocationId, num(t.receivedQty))
    for (const t of transfersOut) add(t.variantId, t.transfer.fromLocationId, -num(t.dispatchedQty))
    for (const s of sales) add(s.variantId, s.sale.locationId, -num(s.stockQtyDeducted))

    const drifts: Array<{ variantId: string; locationId: string; onHand: number; expected: number; drift: number }> = []
    for (const st of stocks) {
      const onHand = num(st.quantity)
      const expected = expectedMap.get(`${st.variantId}::${st.locationId}`) ?? 0
      const drift = Number((onHand - expected).toFixed(3))
      if (Math.abs(drift) > 0.001) {
        drifts.push({ variantId: st.variantId, locationId: st.locationId, onHand, expected, drift })
      }
    }
    return drifts
  },
}
