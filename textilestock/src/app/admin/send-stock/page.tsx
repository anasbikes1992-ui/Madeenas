import { redirect } from 'next/navigation'

export default function LegacySendStockRedirect() {
  redirect('/admin/transfers/new')
}
