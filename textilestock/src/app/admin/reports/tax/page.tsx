'use client'

import { useEffect, useState } from 'react'

interface TaxReportData {
  totalSales: number
  totalRevenue: number
  totalTaxCollected: number
  averageTaxRate: number
  salesCount: number
  locationBreakdown?: Array<{
    locationId: string
    locationName: string
    taxCollected: number
    salesCount: number
  }>
}

export default function AdminTaxReportPage() {
  const [report, setReport] = useState<TaxReportData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/reports/tax')
      .then((r) => r.json())
      .then((json) => setReport(json?.data?.report ?? null))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">VAT &amp; Tax Report</h1>
        <p className="text-sm text-slate-500">Current month sales tax summary and location breakdown (LKR).</p>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Loading tax report...</p>
      ) : !report ? (
        <p className="text-sm text-slate-500">No tax data available.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Sales Count</div>
              <div className="text-xl font-bold text-slate-900">{report.salesCount}</div>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Subtotal Revenue</div>
              <div className="text-xl font-bold text-slate-900">LKR {report.totalRevenue.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">VAT Collected</div>
              <div className="text-xl font-bold text-emerald-700">LKR {report.totalTaxCollected.toFixed(2)}</div>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <div className="text-xs text-slate-500">Effective VAT Rate</div>
              <div className="text-xl font-bold text-slate-900">{report.averageTaxRate.toFixed(1)}%</div>
            </div>
          </div>

          {report.locationBreakdown && report.locationBreakdown.length > 0 && (
            <div className="rounded-xl border bg-white p-4">
              <h2 className="mb-3 text-base font-semibold text-slate-800">VAT by Location</h2>
              <div className="divide-y">
                {report.locationBreakdown.map((loc) => (
                  <div key={loc.locationId} className="flex items-center justify-between py-2 text-sm">
                    <span>{loc.locationName} ({loc.salesCount} sales)</span>
                    <span className="font-semibold">LKR {loc.taxCollected.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
