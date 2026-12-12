import { redirect } from 'next/navigation'

export default function LegacyKpiDashboardRedirect() {
  redirect('/admin/dashboard')
}
