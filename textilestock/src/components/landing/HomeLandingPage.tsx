'use client'

import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { getDashboardPath } from '@/lib/constants'
import ThemeToggle from '@/components/ThemeToggle'
import { KineticMarquee } from '@/components/atelier/KineticMarquee'
import { BentoFlipCard } from '@/components/atelier/BentoFlipCard'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Layers3,
  LogIn,
  Radio,
  Receipt,
  RotateCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  Users,
  Warehouse,
} from 'lucide-react'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
}

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease: EASE } },
}

const MARQUEE_ITEMS = [
  'PURE SILK & HANDLOOM',
  'UHF RFID LIVE AUDITS',
  '18% VAT READY POS',
  'MULTI-BRANCH TRANSFERS',
  'REAL-TIME CREDIT LEDGER',
  'EN · SI · TA STOREFRONT',
  'ZERO OVERSELL CONCURRENCY',
]

const WORKFLOW_CARDS = [
  {
    id: 'catalog',
    tag: '01 · STOREFRONT',
    title: 'Wholesale & Retail Fabric Catalog',
    summary: 'Browse live fabric bolts, color swatches, unit pricing, and real-time branch availability in English, Sinhala, or Tamil.',
    backHeadline: 'Instant swatch-to-order flow',
    backPoints: [
      'Live stock indicators per variant & color hex',
      'Server-computed retail & tier pricing in LKR',
      'Direct inquiry or authenticated cart checkout',
    ],
    cta: 'Open Fabric Catalog',
    href: '/gallery',
    Icon: ShoppingBag,
    span: 'md:col-span-2',
    accent: 'lime',
  },
  {
    id: 'warehouse',
    tag: '02 · INVENTORY',
    title: '2-Phase Stock Transfers',
    summary: 'Dispatch bolts from central godown to retail branches with full approval, transit tracking, and variance resolution.',
    backHeadline: 'Zero unrecorded shrinkage',
    backPoints: [
      'Atomic stock-in, stock-out, and adjustment ledger',
      'Dispatched vs. received reconciliation audit trail',
      'Low-stock threshold alerts before stockouts hit',
    ],
    cta: 'Staff Operations Login',
    href: '/login',
    Icon: Warehouse,
    span: 'md:col-span-1',
    accent: 'botanical',
  },
  {
    id: 'pos',
    tag: '03 · SALES & VAT',
    title: 'Touch-First POS & Finance',
    summary: 'Ring up meter, yard, or roll sales in seconds with automatic 18% VAT breakdown, PDF receipts, and customer credit tracking.',
    backHeadline: 'Built for counter speed',
    backPoints: [
      'Multi-unit conversion (meters, yards, bolts, pcs)',
      'Credit limit enforcement & oldest-first settlements',
      'WhatsApp & PDF receipt generation on checkout',
    ],
    cta: 'Open Sales Hub',
    href: '/sales',
    Icon: Receipt,
    span: 'md:col-span-1',
    accent: 'ink',
  },
  {
    id: 'rfid',
    tag: '04 · TELEMETRY',
    title: 'UHF RFID & Mobile Audits',
    summary: 'Pair handheld UHF RFID readers with the Madeena mobile app to count entire textile racks in seconds — even offline.',
    backHeadline: 'Sub-second rack verification',
    backPoints: [
      'Batch EPC tag encoding & location QR scanning',
      'Offline-first sync queue for basement godowns',
      'Instant variance reports streamed to web admin',
    ],
    cta: 'Access Admin Console',
    href: '/login',
    Icon: Radio,
    span: 'md:col-span-2',
    accent: 'paper',
  },
] as const

const ROLES = [
  { role: 'Super Admin', scope: 'Full system governance, backups, units & audit trails' },
  { role: 'Admin & Manager', scope: 'Catalog pricing, transfer approvals, returns & analytics' },
  { role: 'Store Keeper', scope: 'Godown stock-in, RFID tagging, batch dispatch & counts' },
  { role: 'Shop Staff', scope: 'Counter POS, branch receiving, customer walk-in receipts' },
  { role: 'Finance', scope: '18% VAT tax reports, receivables, credit settlements & P&L' },
  { role: 'Customer', scope: 'Self-service catalog, saved cart, order tracking & returns' },
]

const FAQS = [
  {
    q: 'How does Madeena prevent overselling across multiple branches and online orders?',
    a: 'Every POS checkout, online customer order, and stock transfer runs inside atomic database transactions with strict stock guards, ensuring real-time quantities never go negative even under concurrent sales.',
  },
  {
    q: 'Can we sell fabrics in meters or yards while stocking in full rolls or bolts?',
    a: 'Yes. Madeena includes a built-in unit conversion matrix so warehouse teams receive and audit in rolls or bolts while counter POS and customer checkout deduct exact meter or yard fractions automatically.',
  },
  {
    q: 'How does the 18% VAT and customer credit ledger work?',
    a: 'Retail and wholesale sales automatically compute 18% VAT breakdowns for tax reporting. Eligible wholesale buyers can purchase on credit up to their approved limit, with partial payments applied oldest-invoice-first.',
  },
  {
    q: 'Do customers need an account to browse fabrics?',
    a: 'No. Anyone can explore the live fabric gallery in English, Sinhala, or Tamil and submit an inquiry. Creating a Customer Portal account unlocks saved carts, live order timelines, and return requests.',
  },
]

const ORGANIZATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Madeena Textiles',
  description:
    'Wholesale and retail textile commerce, multi-branch inventory management, 18% VAT POS, and UHF RFID stock control platform.',
}

const FAQ_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQS.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.a,
    },
  })),
}

export default function HomeLandingPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => {
    if (status === 'authenticated' && session?.user) {
      const role = (session.user as { role?: string })?.role
      if (role) {
        router.replace(getDashboardPath(role))
      }
    }
  }, [status, session, router])

  if (status === 'loading' || (status === 'authenticated' && session?.user)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-[var(--primary)] border-t-transparent" />
          <span className="font-mono text-xs uppercase tracking-widest text-[var(--text-muted)]">
            Loading Atelier
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Structured Data (SEO) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_SCHEMA) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }}
      />

      {/* Sticky Neo-Brutalist Navigation */}
      <header className="glass-nav sticky top-0 z-40">
        <div className="atelier-container flex h-18 items-center justify-between gap-4 py-3">
          <Link href="/" className="group flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--primary)] font-display text-lg font-bold text-[var(--primary-fg)] shadow-[var(--shadow-brutal-sm)] transition-transform duration-150 group-hover:-translate-y-0.5">
              M
            </div>
            <div>
              <p className="font-display text-base font-bold leading-none tracking-tight text-[var(--text-primary)]">
                MADEENA
              </p>
              <p className="mt-0.5 hidden font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--text-muted)] sm:block">
                Textile Atelier &amp; Ops
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            <Link
              href="/gallery"
              className="text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--primary)]"
            >
              Catalog
            </Link>
            <a
              href="#workflows"
              className="text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--primary)]"
            >
              Workflows
            </a>
            <a
              href="#roles"
              className="text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--primary)]"
            >
              Roles
            </a>
            <a
              href="#faq"
              className="text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--primary)]"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <ThemeToggle />
            <Link href="/login" className="btn-secondary btn-sm hidden sm:inline-flex">
              <LogIn className="h-3.5 w-3.5" />
              Staff Login
            </Link>
            <Link href="/customer/login" className="btn-primary btn-sm whitespace-nowrap">
              <span className="hidden sm:inline">Customer Portal</span>
              <span className="sm:hidden">Portal</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* HERO SECTION — Editorial Asymmetric + 3D Bento Flip Showcase */}
        <section className="atelier-container pb-14 pt-10 lg:pb-20 lg:pt-14">
          <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <motion.div
              variants={stagger}
              initial="hidden"
              animate="visible"
              className="space-y-6"
            >
              <motion.div variants={fadeUp} className="inline-flex items-center gap-2">
                <span className="badge-lime">
                  <Sparkles className="h-3.5 w-3.5" />
                  LIVE TEXTILE COMMAND CENTER
                </span>
                <span className="hidden font-mono text-xs uppercase tracking-wider text-[var(--text-muted)] sm:inline">
                  v4.0 · Multi-Branch &amp; RFID
                </span>
              </motion.div>

              <motion.h1
                variants={fadeUp}
                className="font-display text-4xl font-bold leading-[1.02] tracking-[-0.035em] text-[var(--text-primary)] sm:text-6xl lg:text-[4.25rem]"
              >
                Every bolt, every branch, every sale —{' '}
                <span className="inline-block rounded-xl bg-[var(--highlight)] px-2.5 py-0.5 text-[#111111] border-[1.5px] border-[#111111]">
                  woven
                </span>{' '}
                into one live ledger.
              </motion.h1>

              <motion.p
                variants={fadeUp}
                className="max-w-xl text-base leading-7 text-[var(--text-secondary)] sm:text-lg"
              >
                Stop losing margin to disconnected stock sheets, manual VAT math, and untracked
                branch transfers. Madeena unifies your fabric storefront, godown inventory,
                touch POS, credit ledger, and UHF RFID audits in real time.
              </motion.p>

              {/* Above-the-fold CTAs */}
              <motion.div
                variants={fadeUp}
                className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center"
              >
                <Link href="/gallery" className="btn-primary btn-lg">
                  Explore Fabric Catalog
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/login" className="btn-secondary btn-lg">
                  <LogIn className="h-4 w-4" />
                  Staff Operations Login
                </Link>
              </motion.div>

              {/* Instant Tabular Metrics Strip */}
              <motion.div
                variants={fadeUp}
                className="grid grid-cols-3 gap-3 pt-4 sm:gap-4"
              >
                {[
                  { val: '200+', label: 'Fabric Variants' },
                  { val: '18%', label: 'Auto VAT Engine' },
                  { val: '7', label: 'Role Guardrails' },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4"
                  >
                    <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)] sm:text-3xl">
                      {m.val}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">{m.label}</p>
                  </div>
                ))}
              </motion.div>
            </motion.div>

            {/* Right Column: Interactive 3D Bento Flip Atelier Stack */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: EASE }}
              className="grid gap-4 sm:grid-cols-2"
            >
              {/* Featured 3D Swatch Flip Card (Full Width) */}
              <BentoFlipCard
                className="sm:col-span-2"
                minHeightClass="min-h-[235px]"
                ariaLabel="Featured Silk Swatch Card — hover or press Enter to inspect inventory specs"
                front={
                  <div className="atelier-card flex h-full flex-col justify-between p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
                          LIVE SWATCH · HOVER TO FLIP
                        </span>
                        <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                          Kanchipuram Emerald Silk
                        </h2>
                      </div>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[#1E7B59] text-white">
                        <RotateCw className="h-4 w-4" />
                      </span>
                    </div>

                    <div className="mt-5 flex items-end justify-between gap-4">
                      <div className="flex items-center gap-2">
                        {['#1E7B59', '#D9F27E', '#111111', '#C8322B', '#E5DCC5'].map((hex) => (
                          <span
                            key={hex}
                            className="h-7 w-7 rounded-full border-[1.5px] border-[var(--border-ink)]"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-xs text-[var(--text-muted)]">RETAIL / METER</p>
                        <p className="font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                          LKR 4,850
                        </p>
                      </div>
                    </div>
                  </div>
                }
                back={
                  <div className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[#111111] p-6 text-[#F5F5F0] shadow-[var(--shadow-brutal)] dark:bg-[#1E7B59] dark:text-white">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[var(--highlight)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#111111]">
                        SKU · MDN-SLK-042
                      </span>
                      <span className="font-mono text-xs text-[var(--highlight)]">IN STOCK</span>
                    </div>
                    <div className="grid grid-cols-3 gap-3 py-3 font-mono text-xs">
                      <div className="rounded-lg bg-white/10 p-2.5">
                        <p className="opacity-70">GODOWN</p>
                        <p className="mt-1 text-base font-bold tabular-nums">148 m</p>
                      </div>
                      <div className="rounded-lg bg-white/10 p-2.5">
                        <p className="opacity-70">SHOWROOM</p>
                        <p className="mt-1 text-base font-bold tabular-nums">42 m</p>
                      </div>
                      <div className="rounded-lg bg-white/10 p-2.5">
                        <p className="opacity-70">RFID TAGS</p>
                        <p className="mt-1 text-base font-bold tabular-nums">12 EPC</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs opacity-85">
                      <span>Unit Conversion: 1 Bolt = 25 Meters</span>
                      <span className="font-semibold text-[var(--highlight)]">Synced Live</span>
                    </div>
                  </div>
                }
              />

              {/* Secondary Flip Card 1: RFID Pulse */}
              <BentoFlipCard
                minHeightClass="min-h-[195px]"
                ariaLabel="UHF RFID Telemetry Card — hover or activate to flip"
                front={
                  <div className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[var(--highlight)] p-5 text-[#111111] shadow-[var(--shadow-brutal-sm)]">
                    <div className="flex items-center justify-between">
                      <Radio className="h-5 w-5" />
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider">
                        UHF RFID
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-3xl font-bold tabular-nums">99.4%</p>
                      <p className="mt-1 text-xs font-semibold">
                        Rack audit accuracy with handheld EPC scanning
                      </p>
                    </div>
                  </div>
                }
                back={
                  <div className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[var(--surface)] p-5 text-[var(--text-primary)] shadow-[var(--shadow-brutal-sm)]">
                    <span className="font-mono text-[11px] font-semibold uppercase text-[var(--primary)]">
                      OFFLINE QUEUE READY
                    </span>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      Scan hundreds of fabric rolls in basement warehouses without Wi-Fi; batch
                      counts reconcile automatically on reconnect.
                    </p>
                    <span className="font-mono text-[11px] font-bold text-[var(--text-primary)]">
                      EPC-Gen2 · Android &amp; Web
                    </span>
                  </div>
                }
              />

              {/* Secondary Flip Card 2: Atomic POS */}
              <BentoFlipCard
                minHeightClass="min-h-[195px]"
                ariaLabel="Atomic POS & Credit Card — hover or activate to flip"
                front={
                  <div className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[var(--surface)] p-5 text-[var(--text-primary)] shadow-[var(--shadow-brutal-sm)]">
                    <div className="flex items-center justify-between">
                      <Layers3 className="h-5 w-5 text-[var(--primary)]" />
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        POS + VAT
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-3xl font-bold tabular-nums">&lt; 15s</p>
                      <p className="mt-1 text-xs font-medium text-[var(--text-secondary)]">
                        Counter checkout with instant PDF &amp; WhatsApp receipt
                      </p>
                    </div>
                  </div>
                }
                back={
                  <div className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[var(--primary)] p-5 text-[var(--primary-fg)] shadow-[var(--shadow-brutal-sm)]">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider opacity-90">
                      ZERO OVERSELL
                    </span>
                    <p className="text-xs leading-relaxed opacity-95">
                      Server-validated pricing, 18% VAT calculation, and real-time credit limit
                      checks protect every transaction.
                    </p>
                    <span className="font-mono text-[11px] font-bold">
                      Cash · Card · Credit · Cheque
                    </span>
                  </div>
                }
              />
            </motion.div>
          </div>
        </section>

        {/* SCROLL-VELOCITY KINETIC MARQUEE */}
        <KineticMarquee items={MARQUEE_ITEMS} baseVelocity={-2.8} variant="ink" />

        {/* WORKFLOWS — 3D BENTO GRID */}
        <section id="workflows" className="atelier-container py-16 lg:py-24">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="section-label">OPERATIONAL ARCHITECTURE</p>
              <h2 className="section-title mt-2">
                Four connected engines. Zero spreadsheet drift.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-[var(--text-secondary)]">
              Hover or tap any Bento card below to flip it and inspect the live capabilities built
              into Madeena.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {WORKFLOW_CARDS.map((card) => {
              const Icon = card.Icon
              const isLime = card.accent === 'lime'
              const isBotanical = card.accent === 'botanical'

              return (
                <BentoFlipCard
                  key={card.id}
                  className={card.span}
                  minHeightClass="min-h-[280px]"
                  ariaLabel={`${card.title} — hover or activate to view details`}
                  front={
                    <div
                      className={`flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] p-6 shadow-[var(--shadow-brutal)] ${
                        isLime
                          ? 'bg-[var(--highlight)] text-[#111111]'
                          : isBotanical
                            ? 'bg-[var(--primary)] text-[var(--primary-fg)]'
                            : 'bg-[var(--surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <span
                          className={`font-mono text-xs font-bold uppercase tracking-[0.14em] ${
                            isLime
                              ? 'text-[#111111]/80'
                              : isBotanical
                                ? 'opacity-90'
                                : 'text-[var(--primary)]'
                          }`}
                        >
                          {card.tag}
                        </span>
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] ${
                            isLime
                              ? 'bg-[#111111] text-[var(--highlight)]'
                              : isBotanical
                                ? 'bg-white/15 text-current'
                                : 'bg-[var(--surface-muted)] text-[var(--text-primary)]'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                      </div>

                      <div className="mt-6">
                        <h3 className="font-display text-2xl font-bold tracking-tight">
                          {card.title}
                        </h3>
                        <p
                          className={`mt-2.5 text-sm leading-6 ${
                            isLime
                              ? 'text-[#111111]/85'
                              : isBotanical
                                ? 'opacity-90'
                                : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {card.summary}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-current/15 pt-4 text-xs font-semibold">
                        <span>Flip for specs</span>
                        <RotateCw className="h-3.5 w-3.5" />
                      </div>
                    </div>
                  }
                  back={
                    <div className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[#111111] p-6 text-[#F5F5F0] shadow-[var(--shadow-brutal)] dark:bg-[#1C1F1C]">
                      <div>
                        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--highlight)]">
                          {card.tag} · INSIDE THE ENGINE
                        </span>
                        <h3 className="mt-2 font-display text-xl font-bold text-white">
                          {card.backHeadline}
                        </h3>
                        <ul className="mt-4 space-y-2.5 text-sm text-[#D4D4CC]">
                          {card.backPoints.map((pt) => (
                            <li key={pt} className="flex items-start gap-2.5">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--highlight)]" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Link
                        href={card.href}
                        prefetch={false}
                        onClick={(e) => e.stopPropagation()}
                        className="btn-lime mt-5 w-full justify-between"
                      >
                        <span>{card.cta}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  }
                />
              )
            })}
          </div>
        </section>

        {/* ROLE MATRIX & SURFACE DIRECTORY */}
        <section
          id="roles"
          className="border-y-[1.5px] border-[var(--border)] bg-[var(--surface-strong)] py-16 lg:py-24"
        >
          <div className="atelier-container">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <div className="space-y-4">
                <p className="section-label">GOVERNANCE &amp; ACCESS</p>
                <h2 className="section-title">
                  Built for every role from godown floor to finance desk.
                </h2>
                <p className="section-copy">
                  Granular role-based permissions ensure storekeepers, sales staff, managers,
                  accountants, and wholesale buyers each see exactly the tools and numbers they
                  need — nothing more, nothing leaked.
                </p>

                <div className="grid gap-3 pt-3 sm:grid-cols-2">
                  {[
                    { label: 'Public Gallery', href: '/gallery', Icon: Store },
                    { label: 'Sales Hub', href: '/sales', Icon: Truck },
                    { label: 'Staff Console', href: '/login', Icon: ShieldCheck },
                    { label: 'Customer Portal', href: '/customer/login', Icon: Users },
                  ].map(({ label, href, Icon }) => (
                    <Link
                      key={label}
                      href={href}
                      prefetch={false}
                      className="flex items-center justify-between rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-sm font-semibold text-[var(--text-primary)] transition-all hover:border-[var(--border-ink)] hover:shadow-[var(--shadow-brutal-sm)]"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-[var(--primary)]" />
                        {label}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)]" />
                    </Link>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {ROLES.map((item, idx) => (
                  <div
                    key={item.role}
                    className="rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--border-ink)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[var(--primary)]">
                        0{idx + 1}
                      </span>
                      <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
                        RBAC
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-bold text-[var(--text-primary)]">
                      {item.role}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-[var(--text-secondary)]">
                      {item.scope}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ ACCORDION (with FAQPage JSON-LD) */}
        <section id="faq" className="atelier-container py-16 lg:py-24">
          <div className="mx-auto max-w-3xl">
            <div className="text-center">
              <p className="section-label">FREQUENTLY ASKED</p>
              <h2 className="section-title mt-2">Operational clarity, answered.</h2>
            </div>

            <div className="mt-10 space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx
                return (
                  <div
                    key={item.q}
                    className="overflow-hidden rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--border-ink)]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left"
                    >
                      <span className="font-display text-base font-bold text-[var(--text-primary)] sm:text-lg">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-[var(--primary)] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: EASE }}
                        >
                          <div className="border-t border-[var(--border)] px-6 py-4 text-sm leading-7 text-[var(--text-secondary)]">
                            {item.a}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* HIGH-CONTRAST CTA BANNER */}
        <section className="atelier-container pb-20">
          <div className="relative overflow-hidden rounded-3xl border-[1.5px] border-[var(--border-ink)] bg-[#111111] p-8 text-[#F5F5F0] shadow-[var(--shadow-brutal-lg)] sm:p-12 dark:bg-[#181A18]">
            <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--highlight)] px-3 py-1 font-mono text-xs font-bold text-[#111111]">
                  READY TO LAUNCH
                </span>
                <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
                  Explore live fabrics or sign in to run your floor.
                </h2>
                <p className="mt-3 text-base leading-7 text-[#B8B8B0]">
                  Instant catalog visibility for buyers. Atomic inventory, POS, and RFID precision
                  for Madeena teams.
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <Link href="/gallery" className="btn-lime btn-lg justify-center">
                  Browse Live Catalog
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-[1.5px] border-white/25 bg-white/5 px-6 py-3.5 text-base font-semibold text-white transition-colors hover:bg-white/15"
                >
                  Create Customer Account
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ARCHITECTURAL FOOTER */}
      <footer className="border-t-[1.5px] border-[var(--border)] bg-[var(--surface)]">
        <div className="atelier-container flex flex-col items-start justify-between gap-6 py-10 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--primary)] font-display text-sm font-bold text-[var(--primary-fg)]">
              M
            </div>
            <div>
              <p className="font-display text-sm font-bold text-[var(--text-primary)]">
                Madeena Textiles
              </p>
              <p className="font-mono text-[11px] text-[var(--text-muted)]">
                Kinetic Atelier Commerce &amp; Inventory OS
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-[var(--text-secondary)]">
            <Link href="/gallery" className="hover:text-[var(--primary)]">
              Catalog
            </Link>
            <Link href="/sales" prefetch={false} className="hover:text-[var(--primary)]">
              Sales Hub
            </Link>
            <Link href="/customer/login" className="hover:text-[var(--primary)]">
              Customer Portal
            </Link>
            <Link href="/login" className="hover:text-[var(--primary)]">
              Staff Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
