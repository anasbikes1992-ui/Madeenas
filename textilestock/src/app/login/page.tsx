'use client'
import { useState, FormEvent, useEffect, Suspense } from 'react'
import { signIn, getSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { getDashboardPath } from '@/lib/constants'
import ThemeToggle from '@/components/ThemeToggle'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const authError = searchParams.get('error')
    if (authError === 'Configuration') {
      setError('Server configuration error. Please contact the administrator.')
    } else if (authError === 'CredentialsSignin') {
      setError('Invalid email or password.')
    } else if (authError) {
      setError(`Authentication error: ${authError}`)
    }
  }, [searchParams])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const result = await signIn('credentials', {
      email,
      password,
      redirect: false,
    })
    setLoading(false)
    if (result?.error) {
      if (result.error === 'Configuration') {
        setError('Server configuration error. Please contact the administrator.')
      } else {
        setError('Invalid email or password.')
      }
    } else if (result?.ok) {
      const session = await getSession()
      const role = (session?.user as { role?: string })?.role || ''
      router.push(getDashboardPath(role))
      router.refresh()
    }
  }

  return (
    <div className="atelier-card p-6 sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <span className="section-label">UNIFIED SIGN IN</span>
          <h2 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
            Access Madeena
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Staff, managers, finance, and customers all sign in here.
          </p>
        </div>
        <Link
          href="/gallery"
          className="shrink-0 font-mono text-xs font-bold text-[var(--primary)] hover:underline"
        >
          Catalog →
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="form-group">
          <label htmlFor="email" className="label">
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            className="input"
            placeholder="you@madeenatextiles.com"
          />
        </div>
        <div className="form-group">
          <label htmlFor="password" className="label">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="input pr-11"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        {error && (
          <div className="rounded-xl border border-[var(--negative)]/30 bg-[var(--negative-tint)] px-4 py-3 text-sm font-medium text-[var(--negative)]">
            {error}
          </div>
        )}
        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full justify-center py-3 text-base"
        >
          {loading ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <>
              Sign in
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>
    </div>
  )
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-8 text-[var(--text-primary)] sm:px-6 lg:px-10">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        {/* Left Editorial Panel */}
        <section className="relative overflow-hidden rounded-3xl border-[1.5px] border-[var(--border-ink)] bg-[#111111] p-8 text-[#F5F5F0] shadow-[var(--shadow-brutal-lg)] sm:p-10 lg:p-12 dark:bg-[#181A18]">
          <div className="flex h-full flex-col justify-between gap-10">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--highlight)] bg-[var(--primary)] font-display text-lg font-bold text-white">
                  M
                </div>
                <div>
                  <p className="font-display text-sm font-bold uppercase tracking-[0.2em] text-white">
                    Madeena Textiles
                  </p>
                  <p className="font-mono text-[11px] text-[#B8B8B0]">
                    Kinetic Atelier Operations
                  </p>
                </div>
              </Link>
              <span className="rounded-full bg-[var(--highlight)] px-3 py-1 font-mono text-[11px] font-bold text-[#111111]">
                ROLE-AWARE
              </span>
            </div>

            <div className="max-w-xl space-y-4">
              <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[var(--highlight)]">
                <ShieldCheck className="h-4 w-4" />
                Zero-Trust RBAC Workspace
              </div>
              <h1 className="font-display text-4xl font-bold leading-[1.02] tracking-tight text-white sm:text-5xl">
                One sign-in for sales, stock, RFID, and finance.
              </h1>
              <p className="text-base leading-7 text-[#B8B8B0]">
                You are automatically routed to your role&apos;s workspace — from warehouse transfers
                and counter POS to finance ledgers or the customer storefront.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ['POS + 18% VAT', 'Instant receipts'],
                ['2-Phase Transfers', 'Zero shrinkage'],
                ['UHF RFID', 'Sub-second audits'],
              ].map(([title, body]) => (
                <div
                  key={title}
                  className="rounded-xl border border-white/15 bg-white/5 p-4"
                >
                  <p className="font-mono text-xs font-bold text-[var(--highlight)]">{title}</p>
                  <p className="mt-1 text-xs text-[#D4D4CC]">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Auth Card */}
        <section className="flex items-center justify-center">
          <div className="w-full max-w-md">
            <div className="mb-4 flex items-center justify-between gap-4">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--primary)]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to home
              </Link>
              <ThemeToggle />
            </div>

            <Suspense
              fallback={
                <div className="atelier-card p-8 text-center font-mono text-xs text-[var(--text-muted)]">
                  Loading sign-in...
                </div>
              }
            >
              <LoginForm />
            </Suspense>

            <div className="mt-6 space-y-2.5 text-center text-sm text-[var(--text-secondary)]">
              <p>
                Want to browse fabrics first?{' '}
                <Link href="/gallery" className="font-semibold text-[var(--primary)] hover:underline">
                  Open the Atelier Catalog →
                </Link>
              </p>
              <p>
                New buyer?{' '}
                <Link href="/signup" className="font-semibold text-[var(--primary)] hover:underline">
                  Create a customer account →
                </Link>
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
