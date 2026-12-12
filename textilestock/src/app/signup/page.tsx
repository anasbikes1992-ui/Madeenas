'use client'

import { FormEvent, useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react'
import ThemeToggle from '@/components/ThemeToggle'

export default function SignupPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    setError('')
    setSuccess('')

    const response = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })

    const data = await response.json()

    if (!response.ok) {
      setLoading(false)
      setError(data.error || 'Could not create your account.')
      return
    }

    const signInResult = await signIn('credentials', {
      email: form.email,
      password: form.password,
      redirect: false,
    })

    setLoading(false)

    if (signInResult?.ok) {
      router.push('/gallery')
      router.refresh()
      return
    }

    setSuccess('Account created successfully. Please sign in.')
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-8 text-[var(--text-primary)] sm:px-6 lg:px-10">
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
        <div className="space-y-6 rounded-3xl border-[1.5px] border-[var(--border-ink)] bg-[var(--surface)] p-8 shadow-[var(--shadow-brutal)] lg:p-10">
          <Link href="/gallery" className="btn-secondary btn-sm w-fit">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Catalog
          </Link>
          <div className="space-y-3">
            <span className="badge-lime">
              <Sparkles className="h-3.5 w-3.5" />
              CUSTOMER PORTAL
            </span>
            <h1 className="font-display text-4xl font-bold leading-[1.04] tracking-tight sm:text-5xl">
              Create your account and track every fabric order live.
            </h1>
            <p className="text-base leading-7 text-[var(--text-secondary)]">
              Unlock saved carts, instant 18% VAT invoices, order fulfillment timelines, and
              streamlined returns across Madeena Textiles.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ['01', 'Register once', 'Email & WhatsApp contact for fast dispatch updates.'],
              ['02', 'Explore live stock', 'Browse real-time fabric swatches and pricing.'],
              ['03', 'Track & reorder', 'Review past invoices, credit balance, and returns.'],
            ].map(([num, title, desc]) => (
              <div
                key={num}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)] p-4"
              >
                <p className="font-mono text-xs font-bold text-[var(--primary)]">{num}</p>
                <p className="mt-2 font-display text-sm font-bold">{title}</p>
                <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="atelier-card p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="section-label">NEW ACCOUNT</span>
              <h2 className="mt-1 font-display text-2xl font-bold">Create customer account</h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                You will be signed in automatically once registered.
              </p>
            </div>
            <ThemeToggle />
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="form-group">
              <label className="label">Full name</label>
              <input
                required
                className="input"
                value={form.name}
                onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="form-group">
                <label className="label">Email</label>
                <input
                  required
                  type="email"
                  className="input"
                  value={form.email}
                  onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="label">Phone / WhatsApp</label>
                <input
                  className="input"
                  value={form.phone}
                  onChange={(e) => setForm((c) => ({ ...c, phone: e.target.value }))}
                  placeholder="+94 77 000 0000"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="form-group">
                <label className="label">Password</label>
                <input
                  required
                  type="password"
                  minLength={7}
                  className="input"
                  value={form.password}
                  onChange={(e) => setForm((c) => ({ ...c, password: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="label">Confirm password</label>
                <input
                  required
                  type="password"
                  minLength={7}
                  className="input"
                  value={form.confirmPassword}
                  onChange={(e) => setForm((c) => ({ ...c, confirmPassword: e.target.value }))}
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-[var(--negative)]/30 bg-[var(--negative-tint)] px-4 py-3 text-sm font-medium text-[var(--negative)]">
                {error}
              </div>
            )}
            {success && (
              <div className="rounded-xl border border-[var(--positive)]/30 bg-[var(--positive-tint)] px-4 py-3 text-sm font-medium text-[var(--positive)]">
                {success}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
              {loading ? 'Creating account...' : 'Create account'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-[var(--primary)] hover:underline">
              Sign in →
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
