'use client'

import { useEffect, useState } from 'react'

type JournalEntry = {
  id: string
  type: 'STOCK_IN' | 'STOCK_OUT' | 'STOCK_ADJUSTMENT'
  productName: string
  unit: string
  fromLocation: string | null
  toLocation: string | null
  quantity: number
  actor: string
  date: string
  note: string | null
}

const TYPE_BADGES: Record<JournalEntry['type'], string> = {
  STOCK_IN: 'badge-green',
  STOCK_OUT: 'badge-indigo',
  STOCK_ADJUSTMENT: 'badge-amber',
}

export default function StockJournalPage() {
  const [rows, setRows] = useState<JournalEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const stockInCount = rows.filter((row) => row.type === 'STOCK_IN').length
  const stockOutCount = rows.filter((row) => row.type === 'STOCK_OUT').length
  const adjustmentCount = rows.filter((row) => row.type === 'STOCK_ADJUSTMENT').length

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/stock-journal?limit=150')
      const payload = await response.json()
      setRows(payload.entries || [])
    } catch {
      setRows([])
      setError('Failed to load stock journal entries. Please refresh.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <div className="space-y-6 fade-in">
      <div className="rounded-3xl bg-linear-to-r from-emerald-600 via-teal-600 to-cyan-600 p-6 text-white shadow-[0_24px_70px_rgba(13,148,136,0.25)]">
        <h1 className="text-3xl font-black">Stock Journal</h1>
        <p className="mt-1 text-sm text-emerald-100">Unified ledger for stock-in, dispatches, acknowledgements, and adjustments.</p>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/15 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-emerald-100">Stock In</p>
            <p className="mt-1 text-2xl font-black">{stockInCount}</p>
          </div>
          <div className="rounded-2xl bg-white/15 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-emerald-100">Stock Out</p>
            <p className="mt-1 text-2xl font-black">{stockOutCount}</p>
          </div>
          <div className="rounded-2xl bg-white/15 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-emerald-100">Adjustments</p>
            <p className="mt-1 text-2xl font-black">{adjustmentCount}</p>
          </div>
        </div>
      </div>

      <div className="card">
        {error ? <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
        {loading ? (
          <div className="space-y-2">
            {[...Array(6)].map((_, index) => (
              <div key={index} className="h-10 rounded bg-[var(--surface-muted)] animate-pulse" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No journal entries found.</p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Product</th>
                  <th>Route</th>
                  <th>Qty</th>
                  <th>By</th>
                  <th>Date</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className={TYPE_BADGES[row.type] || 'badge-gray'}>{row.type}</span>
                    </td>
                    <td>
                      <div className="text-sm font-medium text-[var(--text-primary)]">{row.productName}</div>
                    </td>
                    <td className="text-sm text-[var(--text-secondary)]">
                      {row.fromLocation || '-'}
                      {' -> '}
                      {row.toLocation || '-'}
                    </td>
                    <td className={row.quantity >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium'}>
                      {row.quantity > 0 ? '+' : ''}{row.quantity} {row.unit}
                    </td>
                    <td className="text-sm text-[var(--text-secondary)]">{row.actor}</td>
                    <td className="text-sm text-[var(--text-muted)]">{new Date(row.date).toLocaleString()}</td>
                    <td className="text-sm text-[var(--text-secondary)]">{row.note || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
