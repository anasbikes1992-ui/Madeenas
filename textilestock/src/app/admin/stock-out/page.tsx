import { redirect } from 'next/navigation'

export default function LegacyStockOutRedirect() {
  redirect('/admin/transfers')
}
