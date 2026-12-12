import { CustomerHeader } from '@/components/customer/CustomerHeader'
import PageTransition from '@/components/ui/PageTransition'

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <CustomerHeader />
      <main>
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  )
}
