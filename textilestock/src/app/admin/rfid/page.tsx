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

interface VariantOption {
  id: string
  sku: string
  colorName: string
  productName: string
}

interface GateRow {
  id: string
  name: string
  doorType: string
  alarmEnabled: boolean
  location: { code: string; name: string }
}

interface ExceptionRow {
  id: string
  epc: string
  reason: string
  createdAt: string
  resolvedAt: string | null
  session: {
    purpose: string
    location: { code: string; name: string }
    gate: { name: string } | null
    transfer: { transferNo: string } | null
    purchaseOrder: { poNumber: string; containerRef: string | null } | null
  }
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
  const [variantOptions, setVariantOptions] = useState<VariantOption[]>([])
  const [resolveNotes, setResolveNotes] = useState<Record<string, string>>({})
  const [nfcScanning, setNfcScanning] = useState(false)
  const [nfcSupported, setNfcSupported] = useState(false)
  const [gates, setGates] = useState<GateRow[]>([])
  const [exceptions, setExceptions] = useState<ExceptionRow[]>([])
  const [gateForm, setGateForm] = useState({
    name: '',
    locationId: '',
    doorType: 'MAIN_BAY',
    outerAntennas: '1,2',
    innerAntennas: '3,4',
    alarmEnabled: true,
  })

  useEffect(() => {
    setNfcSupported(typeof window !== 'undefined' && 'NDEFReader' in window)
  }, [])

  async function handleWebNfcScan() {
    setMessage(null)
    if (typeof window === 'undefined' || !('NDEFReader' in window)) {
      setMessage('Web NFC is supported on Android Chrome (HTTPS). Use the Madeena Mobile app for native Phone NFC or UHF RFID scanning.')
      return
    }
    try {
      setNfcScanning(true)
      const NdefCtor = (window as unknown as {
        NDEFReader: new () => {
          scan: () => Promise<void>
          onreading: ((event: {
            serialNumber?: string
            message?: { records?: Array<{ recordType?: string; data?: DataView }> }
          }) => void) | null
          onreadingerror: (() => void) | null
        }
      }).NDEFReader
      const ndef = new NdefCtor()
      await ndef.scan()
      setMessage('NFC scanner active — hold an NFC fabric tag near your device...')
      ndef.onreading = (event) => {
        let tagId = ''
        const records = event.message?.records ?? []
        for (const rec of records) {
          if (rec.recordType === 'text' && rec.data) {
            const decoded = new TextDecoder().decode(rec.data).trim()
            if (decoded) {
              tagId = decoded.toUpperCase()
              break
            }
          }
        }
        if (!tagId && event.serialNumber) {
          tagId = `NFC-${event.serialNumber.replace(/:/g, '').toUpperCase()}`
        }
        if (tagId) {
          setEpcInput(tagId)
          setMessage(`NFC tag detected: ${tagId} — choose a variant and click Assign.`)
          setNfcScanning(false)
        }
      }
      ndef.onreadingerror = () => {
        setMessage('Could not read NFC tag — try holding it closer to the antenna.')
        setNfcScanning(false)
      }
    } catch (err) {
      setNfcScanning(false)
      setMessage(err instanceof Error ? err.message : 'Failed to start Web NFC scan')
    }
  }

  async function loadAll() {
    setLoading(true)
    const [tagsRes, auditsRes, transfersRes, locRes, productsRes, gatesRes, exceptionsRes] = await Promise.all([
      fetch('/api/rfid/tags').then((r) => r.json()).catch(() => ({})),
      fetch('/api/stock-audits').then((r) => r.json()).catch(() => ({})),
      fetch('/api/transfers?status=DISPUTED,PARTIAL_RECEIVED,IN_TRANSIT&limit=50')
        .then((r) => r.json())
        .catch(() => ({})),
      fetch('/api/locations').then((r) => r.json()).catch(() => []),
      fetch('/api/products?limit=500').then((r) => r.json()).catch(() => ({})),
      fetch('/api/rfid/gates').then((r) => r.json()).catch(() => ({})),
      fetch('/api/rfid/exceptions').then((r) => r.json()).catch(() => ({})),
    ])
    setVariantOptions(
      (productsRes?.products ?? []).flatMap((p: { name: string; variants?: Array<{ id: string; sku: string; colorName: string }> }) =>
        (p.variants ?? []).map((v) => ({ id: v.id, sku: v.sku, colorName: v.colorName, productName: p.name }))
      )
    )
    setTags(tagsRes?.data?.tags ?? [])
    setAudits(auditsRes?.data?.audits ?? [])
    setDisputedTransfers(transfersRes?.requests ?? [])
    setLocations(Array.isArray(locRes) ? locRes : locRes?.locations ?? [])
    setGates(gatesRes?.data?.gates ?? [])
    setExceptions(exceptionsRes?.data?.exceptions ?? [])
    setLoading(false)
  }

  async function handleCreateGate(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    if (!gateForm.locationId || !gateForm.name.trim()) {
      setMessage('Gate name and location are required')
      return
    }
    const outerAntennas = gateForm.outerAntennas.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
    const innerAntennas = gateForm.innerAntennas.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
    const res = await fetch('/api/rfid/gates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: gateForm.name.trim(),
        locationId: gateForm.locationId,
        doorType: gateForm.doorType,
        alarmEnabled: gateForm.alarmEnabled,
        antennaZoneMap: outerAntennas.length && innerAntennas.length ? { outerAntennas, innerAntennas } : null,
      }),
    })
    const json = await res.json()
    if (!res.ok) {
      setMessage(json?.error?.message || 'Failed to create gate')
      return
    }
    setMessage(`Gate "${gateForm.name}" created`)
    setGateForm({ name: '', locationId: '', doorType: 'MAIN_BAY', outerAntennas: '1,2', innerAntennas: '3,4', alarmEnabled: true })
    await loadAll()
  }

  async function handleResolveException(id: string) {
    setMessage(null)
    const res = await fetch(`/api/rfid/exceptions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: 'Resolved via Admin Console' }),
    })
    const json = await res.json()
    if (!res.ok) {
      setMessage(json?.error?.message || 'Failed to resolve exception')
      return
    }
    setMessage('Exception resolved')
    await loadAll()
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
        discrepancyNote: resolveNotes[id]?.trim() || 'Supervisor verified and closed variance',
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
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">RFID &amp; NFC Tags, Discrepancies &amp; Stock Audits</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Manage UHF EPC &amp; NFC tag bindings, resolve disputed transfers, print location QRs, and approve audits.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleWebNfcScan()}
            disabled={nfcScanning}
            className="btn-lime btn-sm"
            title={nfcSupported ? 'Tap an NFC fabric tag using Android Chrome' : 'Requires Android Chrome (HTTPS) or Madeena Mobile app'}
          >
            {nfcScanning ? 'Listening for NFC Tag...' : 'Tap NFC Tag (Web NFC)'}
          </button>
          <button
            type="button"
            onClick={() => void handlePrintLocationQrs()}
            className="btn-secondary btn-sm"
          >
            Print Location QR Labels ({locations.length})
          </button>
        </div>
      </div>

      {message && (
        <div className="rounded-lg border border-blue-200 bg-[var(--primary-tint)] px-4 py-3 text-sm text-blue-800">
          {message}
        </div>
      )}

      <form onSubmit={handleAssign} className="grid grid-cols-1 gap-3 rounded-xl border bg-[var(--surface)] p-4 md:grid-cols-3">
        <input
          value={epcInput}
          onChange={(e) => setEpcInput(e.target.value)}
          placeholder="EPC (e.g. E2801160600002049B321001)"
          className="rounded-lg border px-3 py-2 text-sm"
          required
        />
        <select
          value={variantIdInput}
          onChange={(e) => setVariantIdInput(e.target.value)}
          aria-label="Product variant"
          className="rounded-lg border px-3 py-2 text-sm"
          required
        >
          <option value="">Select SKU / variant…</option>
          {variantOptions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.productName} — {v.colorName} ({v.sku})
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Assign RFID Tag
        </button>
      </form>

      <div className="rounded-xl border bg-[var(--surface)] p-4">
        <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">
          In-Transit &amp; Disputed Transfers ({disputedTransfers.length})
        </h2>
        {loading ? (
          <p className="text-sm text-[var(--text-muted)]">Loading...</p>
        ) : disputedTransfers.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No in-transit or disputed transfers.</p>
        ) : (
          <div className="divide-y">
            {disputedTransfers.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    {t.transferNo} · {t.fromLocation.code} → {t.toLocation.code}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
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
                    <>
                      <input
                        value={resolveNotes[t.id] ?? ''}
                        onChange={(e) => setResolveNotes((n) => ({ ...n, [t.id]: e.target.value }))}
                        placeholder="Resolution note"
                        aria-label={`Resolution note for ${t.transferNo}`}
                        className="rounded border px-2 py-1 text-xs"
                      />
                      <button
                      type="button"
                      onClick={() => void handleResolveTransfer(t.id)}
                      className="rounded bg-[var(--primary)] px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Resolve Discrepancy
                    </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-[var(--surface)] p-4">
        <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">
          Open Exceptions ({exceptions.length})
        </h2>
        <p className="mb-3 text-xs text-[var(--text-muted)]">
          Gate scans that could not reconcile automatically — an unknown tag, or stock leaving with no matching
          order behind it. This is the software record behind the physical buzzer alarm.
        </p>
        {exceptions.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No open exceptions.</p>
        ) : (
          <div className="divide-y">
            {exceptions.map((ex) => (
              <div key={ex.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-mono font-medium text-[var(--text-primary)]">{ex.epc}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {ex.session.purpose} @ {ex.session.location.code}
                    {ex.session.gate ? ` · ${ex.session.gate.name}` : ''}
                    {ex.session.transfer ? ` · ${ex.session.transfer.transferNo}` : ''}
                    {ex.session.purchaseOrder ? ` · PO ${ex.session.purchaseOrder.poNumber}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                    {ex.reason.replace(/_/g, ' ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleResolveException(ex.id)}
                    className="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-[var(--surface)] p-4">
        <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">RFID Gates / Doors ({gates.length})</h2>
        <form onSubmit={handleCreateGate} className="mb-4 grid grid-cols-1 gap-3 rounded-lg border bg-[var(--surface-muted)] p-3 md:grid-cols-6">
          <input
            value={gateForm.name}
            onChange={(e) => setGateForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Gate name (e.g. Main Bay Door)"
            aria-label="Gate name"
            className="rounded-lg border px-3 py-2 text-sm md:col-span-2"
          />
          <select
            value={gateForm.locationId}
            onChange={(e) => setGateForm((f) => ({ ...f, locationId: e.target.value }))}
            aria-label="Gate location"
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">Location…</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.code} — {l.name}</option>
            ))}
          </select>
          <select
            value={gateForm.doorType}
            onChange={(e) => setGateForm((f) => ({ ...f, doorType: e.target.value }))}
            aria-label="Door type"
            className="rounded-lg border px-3 py-2 text-sm"
          >
            <option value="MAIN_BAY">Main Bay</option>
            <option value="SIDE">Side Door</option>
            <option value="INTERNAL">Internal</option>
          </select>
          <input
            value={gateForm.outerAntennas}
            onChange={(e) => setGateForm((f) => ({ ...f, outerAntennas: e.target.value }))}
            placeholder="Outer antennas (1,2)"
            aria-label="Outer zone antenna ports"
            className="rounded-lg border px-3 py-2 text-sm"
          />
          <input
            value={gateForm.innerAntennas}
            onChange={(e) => setGateForm((f) => ({ ...f, innerAntennas: e.target.value }))}
            placeholder="Inner antennas (3,4)"
            aria-label="Inner zone antenna ports"
            className="rounded-lg border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 md:col-span-6"
          >
            Add Gate
          </button>
        </form>
        {gates.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No gates configured yet.</p>
        ) : (
          <div className="divide-y">
            {gates.map((g) => (
              <div key={g.id} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <span className="font-medium text-[var(--text-primary)]">{g.name}</span>
                  <span className="ml-2 text-xs text-[var(--text-muted)]">
                    {g.location.code} · {g.doorType.replace('_', ' ')}
                  </span>
                </div>
                {g.alarmEnabled && (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                    Alarm on
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-[var(--surface)] p-4">
          <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">Registered RFID Tags ({tags.length})</h2>
          {loading ? (
            <p className="text-sm text-[var(--text-muted)]">Loading...</p>
          ) : tags.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No RFID tags assigned yet.</p>
          ) : (
            <div className="max-h-96 divide-y overflow-auto">
              {tags.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <div className="font-mono font-medium text-[var(--text-primary)]">{t.epc}</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {t.variant.product.name} · {t.variant.sku} ({t.variant.colorName})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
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

        <div className="rounded-xl border bg-[var(--surface)] p-4">
          <h2 className="mb-3 text-lg font-semibold text-[var(--text-primary)]">Stock Audits ({audits.length})</h2>
          {loading ? (
            <p className="text-sm text-[var(--text-muted)]">Loading...</p>
          ) : audits.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No stock audits submitted yet.</p>
          ) : (
            <div className="max-h-96 divide-y overflow-auto">
              {audits.map((a) => (
                <div key={a.id} className="space-y-1 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {a.auditNo} · {a.location.code}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                      {a.status}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">{a.items.length} SKU line(s)</div>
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
