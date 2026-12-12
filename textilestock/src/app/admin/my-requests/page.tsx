import { redirect } from 'next/navigation'

export default function LegacyMyRequestsRedirect() {
  redirect('/admin/transfers')
}
