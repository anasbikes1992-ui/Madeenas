'use client'
import { useEffect, useMemo, useState, use } from 'react'
import { format } from 'date-fns'
import { MapPin, ScrollText, ArrowDownToLine, ArrowUpFromLine, Package } from 'lucide-react'
import { parseImages } from '@/lib/utils'

interface Variant {
  id: string
  sku: string
  colorName: string
  colorHex: string
  stockUnit: string
  stockUnitLabel?: string
  saleUnitLabel?: string
  lowStockAt: number | string
  costPrice?: number | string | null
  salePrice?: number | string | null
  stocks: Array<{ locationId: string; quantity: number | string; location: { name: string; type: string } }>
  stockIns?: Array<{
    id: string
    createdAt: string
    quantityAddedToStock: number | string
    note?: string | null
    user: { name: string }
    location: { name: string }
  }>
  transferItems?: Array<{
    id: string
    dispatchedQty?: number | string | null
    requestedQty: number | string
    transfer: {
      status: string
      createdAt: string
      dispatchedAt?: string | null
      fromLocation: { name: string }
      toLocation: { name: string }
      note?: string | null
    }
  }>
}

interface ProductDetail {
  id: string
  name: string
  description?: string | null
  images: unknown
  category?: { name: string } | null
  variants: Variant[]
}

interface LedgerEntry {
  date: Date
  type: 'IN' | 'OUT'
  qty: number
  sku: string
  from?: string
  to: string
  note?: string | null
  user?: string
}

const MOVED_STATUSES = ['DISPATCHED', 'IN_TRANSIT', 'PARTIAL_RECEIVED', 'DISPUTED', 'RECEIVED']

export default function ProductDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/products/${id}`)
        if (!res.ok) throw new Error(res.status === 404 ? 'Product not found.' : 'Failed to load product.')
        const data = (await res.json()) as ProductDetail
        if (!cancelled) setProduct(data)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load product.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [id])

  const ledger = useMemo<LedgerEntry[]>(() => {
    if (!product) return []
    const entries: LedgerEntry[] = []
    for (const v of product.variants) {
      for (const si of v.stockIns ?? []) {
        entries.push({
          date: new Date(si.createdAt),
          type: 'IN',
          qty: Number(si.quantityAddedToStock),
          sku: v.sku,
          to: si.location.name,
          note: si.note,
          user: si.user?.name,
        })
      }
      for (const ti of v.transferItems ?? []) {
        if (!MOVED_STATUSES.includes(ti.transfer.status)) continue
        entries.push({
          date: new Date(ti.transfer.dispatchedAt || ti.transfer.createdAt),
          type: 'OUT',
          qty: -Number(ti.dispatchedQty ?? ti.requestedQty),
          sku: v.sku,
          from: ti.transfer.fromLocation.name,
          to: ti.transfer.toLocation.name,
          note: ti.transfer.note,
        })
      }
    }
    return entries.sort((a, b) => b.date.getTime() - a.date.getTime())
  }, [product])

  if (loading) {
    return <div className="surface-card p-8 text-center animate-pulse text-[var(--text-muted)]">Loading product history…</div>
  }
  if (error || !product) {
    return <div className="surface-card p-8 text-center text-[var(--destructive)]">{error ?? 'Product not found.'}</div>
  }

  const images = parseImages(product.images as string)
  const totalStock = product.variants.reduce(
    (sum, v) => sum + v.stocks.reduce((s, st) => s + Number(st.quantity), 0),
    0
  )

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col md:flex-row gap-6 items-start">
        <div className="w-full md:w-48 h-48 rounded-2xl overflow-hidden bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center">
          {images[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={images[0]} alt={product.name} className="w-full h-full object-cover" />
          ) : (
            <Package className="h-16 w-16 text-[var(--text-muted)] opacity-40" aria-hidden />
          )}
        </div>
        <div className="flex-1">
          {product.category && <span className="badge-success mb-2 inline-block">{product.category.name}</span>}
          <h1 className="text-3xl font-black tracking-tight mb-2">{product.name}</h1>
          <p className="text-[var(--text-muted)] mb-4 max-w-2xl">{product.description || 'No description provided.'}</p>
          <div className="flex flex-wrap gap-3">
            <div className="surface-card-soft px-4 py-2">
              <div className="section-label">Variants</div>
              <div className="text-sm font-bold tabular-nums">{product.variants.length}</div>
            </div>
            <div className="surface-card-soft px-4 py-2">
              <div className="section-label">Total stock</div>
              <div className="text-sm font-bold tabular-nums">{totalStock.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-black flex items-center gap-2">
          <MapPin className="h-5 w-5 text-[var(--primary)]" /> Variants &amp; Stock
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {product.variants.map((v) => {
            const low = Number(v.lowStockAt)
            return (
              <div key={v.id} className="surface-card p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="h-8 w-8 rounded-full border border-[var(--border)]" style={{ background: v.colorHex }} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold truncate">{v.colorName}</div>
                    <div className="font-mono text-xs text-[var(--text-muted)]">{v.sku}</div>
                  </div>
                  <div className="text-right text-xs text-[var(--text-muted)]">
                    {v.costPrice != null && <div>Cost {Number(v.costPrice).toLocaleString()}</div>}
                    {v.salePrice != null && <div>Sale {Number(v.salePrice).toLocaleString()}</div>}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {v.stocks.length === 0 && <p className="text-xs text-[var(--text-muted)]">No stock in any location.</p>}
                  {v.stocks.map((s) => {
                    const qty = Number(s.quantity)
                    return (
                      <div key={s.locationId} className="flex items-center justify-between text-sm">
                        <span className="text-[var(--text-muted)]">{s.location.name}</span>
                        <span className={`font-mono font-bold tabular-nums ${qty <= low ? 'text-[var(--destructive)]' : 'text-emerald-600'}`}>
                          {qty.toLocaleString()} <span className="text-[10px] uppercase">{v.stockUnitLabel ?? v.stockUnit}</span>
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-black flex items-center gap-2">
          <ScrollText className="h-5 w-5 text-[var(--primary)]" /> Stock Ledger
        </h2>
        <div className="surface-card overflow-x-auto">
          <table className="table w-full text-left">
            <thead>
              <tr>
                <th className="text-center">Type</th>
                <th>Date / User</th>
                <th>Movement</th>
                <th className="text-right">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((entry, i) => (
                <tr key={i}>
                  <td className="text-center">
                    <span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-lg ${entry.type === 'IN' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'}`}>
                      {entry.type === 'IN' ? <ArrowDownToLine className="h-4 w-4" /> : <ArrowUpFromLine className="h-4 w-4" />}
                    </span>
                  </td>
                  <td>
                    <div className="text-xs font-medium">{format(entry.date, 'MMM d, yyyy')}</div>
                    {entry.user && <div className="text-[10px] text-[var(--text-muted)]">{entry.user}</div>}
                  </td>
                  <td>
                    <div className="text-xs">
                      {entry.type === 'IN' ? (
                        <span>Received at <strong>{entry.to}</strong></span>
                      ) : (
                        <span>From <strong>{entry.from}</strong> to <strong>{entry.to}</strong></span>
                      )}
                      <span className="ml-2 font-mono text-[10px] text-[var(--text-muted)]">{entry.sku}</span>
                    </div>
                    {entry.note && <div className="text-[10px] italic text-[var(--text-muted)] mt-0.5 truncate max-w-[240px]">&ldquo;{entry.note}&rdquo;</div>}
                  </td>
                  <td className={`text-right font-mono font-bold tabular-nums ${entry.type === 'IN' ? 'text-emerald-600' : 'text-orange-600'}`}>
                    {entry.qty > 0 ? `+${entry.qty}` : entry.qty}
                  </td>
                </tr>
              ))}
              {ledger.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[var(--text-muted)]">No transaction history available.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
