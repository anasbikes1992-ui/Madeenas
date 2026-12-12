import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import PageTransition from '@/components/ui/PageTransition'
import ThemeToggle from '@/components/ThemeToggle'
import Link from 'next/link'

export default async function FinanceLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session) redirect('/login')
  const role = session.user.role
  if (!['SUPER_ADMIN', 'ADMIN', 'FINANCE'].includes(role)) redirect('/admin/dashboard')
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="glass-nav sticky top-0 z-30 flex items-center justify-between px-6 py-3">
        <Link href="/admin/finance/dashboard" className="text-sm font-black tracking-tight">
          MADEENA <span className="text-[var(--text-muted)] font-semibold">/ Finance</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/admin/finance/credit" className="text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)]">
            Credit
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="page-shell py-6">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  )
}
