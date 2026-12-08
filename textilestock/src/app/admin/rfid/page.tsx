'use client'

import { useEffect, useState } from 'react'
import { generateLocationQrPDF } from '@/lib/barcode'

interface RfidTagRow {
  id: string
  epc: string
  status: string
  assignedAt: string
  variant: {
    id: string
    sku: string
    colorName: string
    product: { name: string }
  }
}

interface StockAuditRow {
  id: string
  auditNo: string
  status: string
  createdAt: string
  location: { code: string; name: string }
  items: Array<{
    id: string
    expectedQty: number
    detectedQty: number
    varianceQty: number
    variant: { sku: string; product: { name: string } }
  }>
}

interface TransferRow {
  id: string
  transferNo: string
  status: string
  note?: string | null
  fromLocation: { code: string; name: string }
  toLocation: { code: string; name: string }
  items: Array<{
    id: string
    dispatchedQty?: number | null
    receivedQty?: number | null
    discrepancyNote?: string | null
    variant: { sku: string; product: { name: string } }
  }>
}

interface LocationRow {
  id: string
  code: string
  name: string
  type: string
}

export default function AdminRfidPage() {
  const [tags, setTags] = useState<RfidTagRow[]>([])
  const [audits, setAudits] = useState<StockAuditRow[]>([])
  const [disputedTransfers, setDisputedTransfers] = useState<TransferRow[]>([])
  const [locations, setLocations] = useState<LocationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [epcInput, setEpcInput] = useState('')
  const [variantIdInput, setVariantIdInput] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  async function loadAll() {
    setLoading(true)
    const [tagsRes, auditsRes, transfersRes, locRes] = await Promise.all([
      fetch('/api/rfid/tags').then((r) => r.json()).catch(() => ({})),
      fetch('/api/stock-audits').then((r) => r.json()).catch(() => ({})),
      fetch('/api/transfers?status=DISPUTED,PARTIAL_RECEIVED,IN_TRANSIT&limit=50')
        .then((r) => r.json())
        .catch(() => ({})),
      fetch('/api/locations').then((r) => r.json()).catch(() => []),
    ])
    setTags(tagsRes?.data?.tags ?? [])
    setAudits(auditsRes?.data?.audits ?? [])
    setDisputedTransfers(transfersRes?.requests ?? [])
    setLocations(Array.isArray(locRes) ? locRes : locRes?.locations ?? [])
    setLoading(false)
  }

  useEffect(() => {
    void loadAll()
  }, [])

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    const res = await fetch('/api/rfid/tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ epc: epcInput, variantId: variantIdInput }),
    })
    const json = await res.json()
    if (!res.ok) {
      setMessage(json?.error?.message || 'Failed to assign tag')
      return
    }
    setEpcInput('')
    setVariantIdInput('')
    setMessage('RFID tag assigned successfully')
    await loadAll()
  }

  async function handleRetireTag(id: string) {
    setMessage(null)
    const res = await fetch(`/api/rfid/tags/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'retire', status: 'RETIRED', reason: 'Retired via Admin Console' }),
    })
    const json = await res.json()
    if (!res.ok) {
      setMessage(json?.error?.message || 'Failed to retire tag')
      return
    }
    setMessage('RFID tag retired')
    await loadAll()
  }

  async function handleApproveAudit(id: string) {
    setMessage(null)
    const res = await fetch(`/api/stock-audits/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approve' }),
    })
    const json = await res.json()
    if (!res.ok) {
      setMessage(json?.error?.message || 'Failed to approve audit')
      return
    }
    setMessage('Stock audit approved & inventory adjusted')
    await loadAll()
  }

  async function handleResolveTransfer(id: string) {
    setMessage(null)
    const res = await fetch(`/api/transfers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'resolve_discrepancy',
        discrepancyNote: 'Supervisor verified and closed variance',
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setMessage(json?.error || 'Failed to resolve discrepancy')
      return
    }
    setMessage('Transfer discrepancy resolved')
    await loadAll()
  }

  async function handlePrintLocationQrs() {
    if (locations.length === 0) {
      setMessage('No locations loaded to print')
      return
    }
    await generateLocationQrPDF(locations)
    setMessage(`Generated QR PDF for ${locations.length} location(s)`)
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">RFID Tags, Discrepancies &amp; Stock Audits</h1>
          <p className="text-sm text-slate-500">
            Manage UHF EPC tag bindings, resolve disputed transfers, print location QRs, and approve RFID audits.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handlePrintLocationQrs()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Print Location QR Labels ({locations.length})
        </button>
      </div>

      {message && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          {message}
        </div>
      )}

      <form onSubmit={handleAssign} className="grid grid-cols-1 gap-3 rounded-xl border bg-white p-4 md:grid-cols-3">
        <input
          value={epcInput}
          onChange={(e) => setEpcInput(e.target.value)}
          placeholder="EPC (e.g. E2801160600002049B321001)"
          className="rounded-lg border px-3 py-2 text-sm"
          required
        />
        <input
          value={variantIdInput}
          onChange={(e) => setVariantIdInput(e.target.value)}
          placeholder="ProductVariant ID"
          className="rounded-lg border px-3 py-2 text-sm"
          required
        />
        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Assign RFID Tag
        </button>
      </form>

      <div className="rounded-xl border bg-white p-4">
        <h2 className="mb-3 text-lg font-semibold text-slate-800">
          In-Transit &amp; Disputed Transfers ({disputedTransfers.length})
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500">Loading...</p>
        ) : disputedTransfers.length === 0 ? (
          <p className="text-sm text-slate-500">No in-transit or disputed transfers.</p>
        ) : (
          <div className="divide-y">
            {disputedTransfers.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">
                    {t.transferNo} · {t.fromLocation.code} → {t.toLocation.code}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t.items
                      .map((i) => `${i.variant.sku}: ${i.receivedQty ?? 0}/${i.dispatchedQty ?? 0}`)
                      .join(' | ')}
                  </div>
                  {t.note && <div className="text-xs text-rose-600">{t.note}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                    {t.status}
                  </span>
                  {(t.status === 'DISPUTED' || t.status === 'PARTIAL_RECEIVED') && (
                    <button
                      type="button"
                      onClick={() => void handleResolveTransfer(t.id)}
                      className="rounded bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Resolve Discrepancy
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-4">
          <h2 className="mb-3 text-lg font-semibold text-slate-800">Registered RFID Tags ({tags.length})</h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : tags.length === 0 ? (
            <p className="text-sm text-slate-500">No RFID tags assigned yet.</p>
          ) : (
            <div className="max-h-96 divide-y overflow-auto">
              {tags.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <div className="font-mono font-medium text-slate-900">{t.epc}</div>
                    <div className="text-xs text-slate-500">
                      {t.variant.product.name} · {t.variant.sku} ({t.variant.colorName})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {t.status}
                    </span>
                    {t.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => void handleRetireTag(t.id)}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Retire
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border bg-white p-4">
          <h2 className="mb-3 text-lg font-semibold text-slate-800">Stock Audits ({audits.length})</h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading...</p>
          ) : audits.length === 0 ? (
            <p className="text-sm text-slate-500">No stock audits submitted yet.</p>
          ) : (
            <div className="max-h-96 divide-y overflow-auto">
              {audits.map((a) => (
                <div key={a.id} className="space-y-1 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {a.auditNo} · {a.location.code}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                      {a.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">{a.items.length} SKU line(s)</div>
                  {(a.status === 'IN_PROGRESS' || a.status === 'PENDING_APPROVAL') && (
                    <button
                      type="button"
                      onClick={() => void handleApproveAudit(a.id)}
                      className="mt-1 rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve &amp; Post Adjustments
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
