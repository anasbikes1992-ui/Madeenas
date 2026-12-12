'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import Link from 'next/link'
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge'
import { VATBreakdownTable } from '@/components/shared/VATBreakdown'
import { formatCurrency } from '@/lib/tax'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'

interface OrderItem {
  id: string
  quantity: number
  unitPrice: number
  subTotal: number
  total: number
  saleUnit: string
  variant: {
    sku: string
    colorName: string
    product: { name: string }
  }
}

interface Order {
  id: string
  orderNumber: string
  status: string
  createdAt: string
  subTotal: number
  taxRate: number
  taxAmount: number
  grandTotal: number
  shippingAddress: string
  customerPhone: string
  note?: string
  approvedAt?: string
  items: OrderItem[]
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { status: sessionStatus } = useSession()
  const router = useRouter()
  const [orderId, setOrderId] = useState<string | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)
  const [showCancelDialog, setShowCancelDialog] = useState(false)

  // Unwrap async params once on mount
  useEffect(() => {
    void params.then(p => setOrderId(p.id))
  }, [params])

  useEffect(() => {
    if (sessionStatus === 'unauthenticated') {
      router.push('/customer/login')
    } else if (sessionStatus === 'authenticated' && orderId) {
      loadOrder()
    }
  }, [sessionStatus, router, orderId])

  const loadOrder = async () => {
    if (!orderId) return
    try {
      const res = await fetch(`/api/orders/${orderId}`)
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to load order')
      }

      setOrder(data.data)
    } catch (error) {
      toast.error('Failed to load order')
      router.push('/customer/orders')
    } finally {
      setLoading(false)
    }
  }

  const handleCancelOrder = async () => {
    if (!orderId) return
    setCancelling(true)
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Customer requested cancellation' })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to cancel order')
      }

      toast.success('Order cancelled successfully')
      setOrder(data.data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to cancel order')
    } finally {
      setCancelling(false)
    }
  }

  if (sessionStatus === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    )
  }

  if (!order) {
    return null
  }

  const canCancel = order.status === 'PENDING'

  return (
    <div className="min-h-screen bg-[var(--surface-muted)]">
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="bg-[var(--surface)] rounded-2xl shadow-lg p-8 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
            <div>
              <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">{order.orderNumber}</h1>
              <p className="text-[var(--text-secondary)]">
                Placed on {new Date(order.createdAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </p>
            </div>
            <OrderStatusBadge status={order.status as any} />
          </div>

          {canCancel && (
            <button
              onClick={() => setShowCancelDialog(true)}
              disabled={cancelling}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cancelling ? 'Cancelling...' : 'Cancel Order'}
            </button>
          )}
        </div>

        <div className="grid lg:grid-cols-2 gap-8 mb-8">
          {/* Shipping Info */}
          <div className="bg-[var(--surface)] rounded-2xl shadow-lg p-8">
            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">Shipping Information</h2>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-[var(--text-secondary)] font-medium mb-1">Address:</p>
                <p className="text-[var(--text-primary)]">{order.shippingAddress}</p>
              </div>
              <div>
                <p className="text-[var(--text-secondary)] font-medium mb-1">Phone:</p>
                <p className="text-[var(--text-primary)]">{order.customerPhone}</p>
              </div>
            </div>
          </div>

          {/* Billing Info */}
          <div className="bg-[var(--surface)] rounded-2xl shadow-lg p-8">
            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4">Order Status</h2>
            <div className="space-y-3 text-sm">
              {order.approvedAt ? (
                <div>
                  <p className="text-[var(--text-secondary)] font-medium mb-1">Approved on:</p>
                  <p className="text-[var(--text-primary)]">{new Date(order.approvedAt).toLocaleDateString()}</p>
                </div>
              ) : (
                <p className="text-[var(--text-secondary)]">Awaiting review by our team.</p>
              )}
            </div>
          </div>
        </div>

        {/* Order Items */}
        <div className="bg-[var(--surface)] rounded-2xl shadow-lg p-8 mb-8">
          <h2 className="text-xl font-bold text-[var(--text-primary)] mb-6">Order Items</h2>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[var(--border)]">
                <tr className="text-left text-sm text-[var(--text-secondary)]">
                  <th className="pb-3">Product</th>
                  <th className="pb-3 text-right">Quantity</th>
                  <th className="pb-3 text-right">Unit Price</th>
                  <th className="pb-3 text-right">Subtotal</th>
                  <th className="pb-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {order.items.map(item => (
                  <tr key={item.id} className="text-sm">
                    <td className="py-4">
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">{item.variant.product.name}</p>
                        <p className="text-xs text-[var(--text-muted)]">{item.variant.colorName} · {item.variant.sku}</p>
                      </div>
                    </td>
                    <td className="py-4 text-right text-[var(--text-primary)]">
                      {item.quantity} {item.saleUnit}
                    </td>
                    <td className="py-4 text-right text-[var(--text-primary)]">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="py-4 text-right text-[var(--text-primary)]">
                      {formatCurrency(item.subTotal)}
                    </td>
                    <td className="py-4 text-right font-semibold text-[var(--text-primary)]">
                      {formatCurrency(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Order Summary */}
        <div className="bg-[var(--surface)] rounded-2xl shadow-lg p-8">
          <h2 className="text-xl font-bold text-[var(--text-primary)] mb-6">Order Summary</h2>

          <VATBreakdownTable
            subTotal={order.subTotal}
            taxRate={order.taxRate}
            taxAmount={order.taxAmount}
            grandTotal={order.grandTotal}
          />

          {order.note && (
            <div className="mt-6 pt-6 border-t border-[var(--border)]">
              <p className="text-sm font-medium text-[var(--text-secondary)] mb-2">Order Notes:</p>
              <p className="text-sm text-[var(--text-secondary)]">{order.note}</p>
            </div>
          )}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/customer/orders"
            className="text-[var(--primary)] hover:text-indigo-700 font-semibold"
          >
            ← Back to Orders
          </Link>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showCancelDialog}
        onClose={() => setShowCancelDialog(false)}
        onConfirm={handleCancelOrder}
        title="Cancel Order"
        message="Are you sure you want to cancel this order? This action cannot be undone."
        confirmText="Cancel Order"
        cancelText="Keep Order"
        variant="danger"
      />
    </div>
  )
}
