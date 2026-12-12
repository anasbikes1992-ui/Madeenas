'use client'

import { useSession, signOut } from 'next-auth/react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ShoppingCart, Package, ClipboardList, LogOut, Menu, X, User, RotateCcw } from 'lucide-react'
import ThemeToggle from '@/components/ThemeToggle'

export function CustomerHeader() {
  const { data: session, status } = useSession()
  const pathname = usePathname()
  const [cartCount, setCartCount] = useState(0)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (status !== 'authenticated') return
    fetch('/api/cart')
      .then(r => r.json())
      .then(d => {
        const items = d?.data?.items ?? []
        setCartCount(items.length)
      })
      .catch(() => {})
  }, [status, pathname])

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  if (pathname?.startsWith('/customer/login') || pathname?.startsWith('/customer/signup')) {
    return null
  }

  const navLinks = [
    { href: '/customer/products', label: 'Products', icon: Package },
    { href: '/customer/orders', label: 'My Orders', icon: ClipboardList },
    { href: '/customer/returns', label: 'Returns', icon: RotateCcw },
  ]

  const isActive = (href: string) => pathname?.startsWith(href)
  const linkCls = (active: boolean) =>
    `flex items-center gap-2 px-4 py-2 min-h-10 rounded-xl text-sm font-semibold transition-all ${
      active
        ? 'bg-[var(--primary)]/10 text-[var(--primary)]'
        : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
    }`

  return (
    <header className="glass-nav sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          <Link href="/customer/products" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--primary)] font-display text-sm font-bold text-[var(--primary-fg)] shadow-[var(--shadow-brutal-sm)] transition-transform group-hover:-translate-y-0.5">
              M
            </div>
            <span className="hidden font-display text-sm font-bold tracking-tight text-[var(--text)] sm:block">Madeena Textiles</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Customer navigation">
            {navLinks.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={linkCls(!!isActive(href))}>
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/customer/cart"
              aria-label={`Cart${cartCount > 0 ? `, ${cartCount} items` : ''}`}
              className={`relative ${linkCls(!!isActive('/customer/cart'))}`}
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:block">Cart</span>
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-[var(--border-ink)] bg-[var(--highlight)] px-1 font-mono text-[10px] font-bold text-[#111111]">
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>

            <ThemeToggle />

            {status === 'authenticated' && session?.user && (
              <div className="hidden md:flex items-center gap-2 pl-2 border-l border-[var(--border)] ml-1">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--surface-muted)]">
                  <User className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span className="text-xs font-semibold text-[var(--text)] max-w-[100px] truncate">
                    {session.user.name ?? session.user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut({ callbackUrl: '/customer/login' })}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 transition-all"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(o => !o)}
              className="md:hidden flex h-10 w-10 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--surface-muted)] transition-colors"
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[var(--border)] py-3 space-y-1 pb-4">
            {navLinks.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={linkCls(!!isActive(href))}>
                <Icon className="w-4 h-4" />
                {label}
              </Link>
            ))}
            {status === 'authenticated' && (
              <button
                type="button"
                onClick={() => void signOut({ callbackUrl: '/customer/login' })}
                className="w-full flex items-center gap-3 px-4 py-2.5 min-h-10 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
