import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { ok, fail } from '@/lib/api-response'
import { getApiUser } from '@/lib/api-auth'
import { num } from '@/lib/money'

const ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])

export async function GET(request: NextRequest) {
  const user = await getApiUser(request)
  if (!user) return fail('Unauthorized', 401, 'UNAUTHORIZED')

  const role = (user.role ?? '').toUpperCase()
  if (!ALLOWED_ROLES.has(role)) return fail('Forbidden', 403, 'FORBIDDEN')

  const { searchParams } = new URL(request.url)
  const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') ?? '20', 10)))

  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)

  const [
    monthlySales,
    creditSummary,
    monthlyPayments,
    disputedTransfersCount,
    pendingAuditsCount,
    pendingReturnsCount,
    recentTransfers,
  ] = await Promise.all([
    prisma.sale.aggregate({
      _sum: { grandTotal: true, taxAmount: true },
      _count: { id: true },
      where: { deletedAt: null, createdAt: { gte: monthStart } },
    }),
    prisma.creditLedger.aggregate({
      _sum: { totalOwed: true },
    }),
    prisma.creditPayment.aggregate({
      _sum: { amount: true },
      where: { createdAt: { gte: monthStart } },
    }),
    prisma.stockTransfer.count({
      where: { status: { in: ['DISPUTED', 'PARTIAL_RECEIVED'] } },
    }),
    prisma.stockAudit.count({
      where: { status: 'PENDING_APPROVAL' },
    }),
    prisma.return.count({
      where: { status: { in: ['PENDING', 'APPROVED'] } },
    }),
    prisma.stockTransfer.findMany({
      where: { status: { in: ['RECEIVED', 'DISPUTED', 'PARTIAL_RECEIVED', 'IN_TRANSIT', 'DISPATCHED'] } },
      take: limit,
      orderBy: { updatedAt: 'desc' },
      include: {
        fromLocation: { select: { name: true } },
        toLocation: { select: { name: true } },
        receivedByUser: { select: { name: true } },
        dispatchedByUser: { select: { name: true } },
        items: {
          include: {
            variant: {
              select: {
                sku: true,
                stockUnit: true,
                product: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
  ])

  const pendingReviews = disputedTransfersCount + pendingAuditsCount + pendingReturnsCount

  const recentReviews = recentTransfers.flatMap((t) =>
    t.items.map((item) => {
      const reviewStatus =
        t.status === 'RECEIVED'
          ? 'MATCHED'
          : t.status === 'DISPUTED' || t.status === 'PARTIAL_RECEIVED'
            ? 'DISCREPANCY'
            : 'PENDING'
      return {
        id: `${t.id}:${item.id}`,
        transferId: t.id,
        transferNo: t.transferNo,
        status: reviewStatus,
        notes: item.discrepancyNote ?? t.note ?? `To ${t.toLocation.name}`,
        reviewer: {
          name: t.receivedByUser?.name ?? t.dispatchedByUser?.name ?? null,
        },
        stockOut: {
          quantityRequested: num(item.requestedQty),
          quantityApproved: num(item.receivedQty ?? item.dispatchedQty ?? item.requestedQty),
          fromLocation: { name: t.fromLocation.name },
          toLocation: { name: t.toLocation.name },
          product: {
            name: `${item.variant.product.name} (${item.variant.sku})`,
            unit: item.variant.stockUnit,
          },
        },
      }
    })
  )

  return ok({
    summary: {
      monthlyRevenue: num(monthlySales._sum.grandTotal),
      monthlyTaxCollected: num(monthlySales._sum.taxAmount),
      monthlySalesCount: monthlySales._count.id,
      totalCreditOwed: num(creditSummary._sum.totalOwed),
      monthlyCreditCollected: num(monthlyPayments._sum.amount),
      pendingReviews,
    },
    recentReviews: recentReviews.slice(0, limit),
  })
}
