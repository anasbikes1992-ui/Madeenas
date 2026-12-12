import { redirect } from 'next/navigation'

export default function LegacyNewRequestRedirect() {
  redirect('/admin/transfers/new')
}
