import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { num } from '@/lib/money'
import { withDurableIdempotency, IdempotencyConflictError } from '@/lib/idempotency'
import { z } from 'zod'

const patchAuditSchema = z.object({
  action: z.enum(['submit', 'approve', 'cancel']),
  note: z.string().max(300).optional(),
})

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON body', 400, 'BAD_REQUEST')
  }

  const parsed = patchAuditSchema.safeParse(body)
  if (!parsed.success) return fail('Validation error', 400, 'VALIDATION_ERROR')

  const existing = await prisma.stockAudit.findUnique({
    where: { id },
    include: { items: true, location: true },
  })
  if (!existing) return fail('Stock audit not found', 404, 'NOT_FOUND')

  const { action, note } = parsed.data

  if (action === 'submit') {
    if (!hasPermission(user.role, 'stock.audit', user)) return fail('Forbidden', 403, 'FORBIDDEN')
    const res = await prisma.stockAudit.updateMany({
      where: { id, status: 'IN_PROGRESS' },
      data: { status: 'PENDING_APPROVAL', ...(note ? { note } : {}) },
    })
    if (res.count === 0) return fail('Audit must be IN_PROGRESS to submit', 409, 'INVALID_STATE')
    const audit = await prisma.stockAudit.findUnique({ where: { id }, include: { items: true } })
    return ok({ audit })
  }

  if (action === 'cancel') {
    if (!hasPermission(user.role, 'stock.audit', user)) return fail('Forbidden', 403, 'FORBIDDEN')
    const res = await prisma.stockAudit.updateMany({
      where: { id, status: { in: ['IN_PROGRESS', 'PENDING_APPROVAL'] } },
      data: { status: 'CANCELLED', ...(note ? { note } : {}) },
    })
    if (res.count === 0) return fail('Cannot cancel posted audit', 409, 'INVALID_STATE')
    const audit = await prisma.stockAudit.findUnique({ where: { id } })
    return ok({ audit })
  }

  // action === 'approve'
  if (!hasPermission(user.role, 'stock.adjust', user)) return fail('Forbidden', 403, 'FORBIDDEN')
  const idempotencyKey = request.headers.get('x-idempotency-key')

  try {
    const { result } = await withDurableIdempotency(
      `STOCK_AUDIT_APPROVE:${id}`,
      idempotencyKey,
      user.id,
      async () => {
        return prisma.$transaction(async (tx) => {
          const transition = await tx.stockAudit.updateMany({
            where: { id, status: { in: ['IN_PROGRESS', 'PENDING_APPROVAL'] } },
            data: {
              status: 'POSTED',
              approvedById: user.id,
              approvedAt: new Date(),
              ...(note ? { note } : {}),
            },
          })
          if (transition.count === 0) {
            throw new Error('AUDIT_NOT_APPROVABLE')
          }

          for (const item of existing.items) {
            const lockedRows = await tx.$queryRaw<Array<{ quantity: unknown }>>`
              SELECT "quantity" FROM "Stock"
              WHERE "variantId" = ${item.variantId} AND "locationId" = ${existing.locationId}
              FOR UPDATE
            `
            const prev = lockedRows.length > 0 ? num(lockedRows[0].quantity as number) : 0
            const detected = num(item.detectedQty)
            const liveDelta = Number((detected - prev).toFixed(3))
            if (Math.abs(liveDelta) < 0.0001) continue

            await tx.stock.upsert({
              where: { variantId_locationId: { variantId: item.variantId, locationId: existing.locationId } },
              update: { quantity: detected },
              create: {
                variantId: item.variantId,
                locationId: existing.locationId,
                quantity: detected,
              },
            })

            await tx.stockAuditItem.update({
              where: { id: item.id },
              data: { expectedQty: prev, varianceQty: liveDelta },
            })

            await tx.stockAdjustment.create({
              data: {
                locationId: existing.locationId,
                variantId: item.variantId,
                previousQuantity: prev,
                countedQuantity: detected,
                delta: liveDelta,
                reason: 'STOCKTAKE',
                note: `Audit ${existing.auditNo}: ${note ?? 'Approved RFID/cycle count'}`,
                adjustedBy: user.id,
              },
            })
          }

          await tx.auditLog.create({
            data: {
              userId: user.id,
              action: 'STOCK_AUDIT_POSTED',
              entity: 'StockAudit',
              entityId: id,
              details: `Posted stock audit ${existing.auditNo} at ${existing.location.code}`,
            },
          })

          return tx.stockAudit.findUnique({ where: { id }, include: { items: true } })
        })
      }
    )
    return ok({ audit: result })
  } catch (err) {
    if (err instanceof IdempotencyConflictError) return fail(err.message, 409, 'IDEMPOTENCY_CONFLICT')
    if (err instanceof Error && err.message === 'AUDIT_NOT_APPROVABLE') {
      return fail('Audit already posted or cancelled', 409, 'INVALID_STATE')
    }
    throw err
  }
}
