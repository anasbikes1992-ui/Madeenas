'use client'

import Link from 'next/link'
import { useState, useEffect, useMemo, type FormEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Globe2,
  Heart,
  Layers3,
  LogIn,
  PackageCheck,
  RotateCw,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { parseImages } from '@/lib/utils'
import { formatCurrency } from '@/lib/tax'
import {
  resolveStorefrontLanguage,
  STOREFRONT_LANGUAGES,
  STOREFRONT_LANGUAGE_LABELS,
  storefrontDictionary,
  type StorefrontLanguage,
} from '@/lib/i18n'
import ThemeToggle from '@/components/ThemeToggle'
import { KineticMarquee } from '@/components/atelier/KineticMarquee'
import { BentoFlipCard } from '@/components/atelier/BentoFlipCard'

type ProductItem = {
  id: string
  name: string
  design: string
  color: string
  colorHex: string
  sku: string
  unit: string
  description?: string | null
  images: string
  lowStockAt: number
  retailPrice?: number | null
  stocks?: Array<{ quantity: number }>
  category?: { id: string; name: string; color: string } | null
}

type CategoryItem = {
  id: string
  name: string
  slug: string
  color: string
}

type InquiryFormState = {
  customerName: string
  customerEmail: string
  customerPhone: string
  quantity: string
  note: string
}

const INITIAL_INQUIRY: InquiryFormState = {
  customerName: '',
  customerEmail: '',
  customerPhone: '',
  quantity: '1',
  note: '',
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

export default function EnhancedGallery() {
  const [products, setProducts] = useState<ProductItem[]>([])
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState('')
  const [search, setSearch] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null)
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false)
  const [language, setLanguage] = useState<StorefrontLanguage>('en')

  // Direct inquiry state (merged from legacy StorefrontPage)
  const [inquiryOpen, setInquiryOpen] = useState(false)
  const [inquiryForm, setInquiryForm] = useState<InquiryFormState>(INITIAL_INQUIRY)
  const [submittingInquiry, setSubmittingInquiry] = useState(false)
  const [inquirySubmitted, setInquirySubmitted] = useState(false)

  const copy = storefrontDictionary[language]

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('madeena-storefront-lang')
      setLanguage(resolveStorefrontLanguage(saved ?? navigator.language))
    }
  }, [])

  function changeLanguage(next: StorefrontLanguage) {
    setLanguage(next)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('madeena-storefront-lang', next)
    }
  }

  async function loadProducts() {
    setLoading(true)
    try {
      const response = await fetch('/api/gallery')
      const data = await response.json()
      setProducts((data.products || []).map(flattenProduct))
      setCategories(data.categories || [])
    } catch {
      toast.error('Failed to load fabric catalog')
    } finally {
      setLoading(false)
    }
  }

  // /api/gallery returns each product with its variants nested; this card
  // shows one representative swatch per product, so surface the first
  // variant's color/SKU/unit/stock up to the top level it expects.
  function flattenProduct(raw: any): ProductItem {
    const primaryVariant = raw.variants?.[0]
    const stocks = (raw.variants ?? []).flatMap((v: any) => v.stocks ?? [])
    return {
      id: raw.id,
      name: raw.name,
      design: raw.category?.name ?? '',
      color: primaryVariant?.colorName ?? '',
      colorHex: primaryVariant?.colorHex ?? '#6366f1',
      sku: primaryVariant?.sku ?? '',
      unit: primaryVariant?.saleUnit ?? primaryVariant?.stockUnit ?? '',
      description: raw.description,
      images: raw.images,
      lowStockAt: primaryVariant ? Number(primaryVariant.lowStockAt) : 0,
      retailPrice: raw.retailPrice ?? null,
      stocks,
      category: raw.category,
    }
  }

  useEffect(() => {
    void loadProducts()
  }, [])

  const filteredProducts = useMemo(() => {
    let result = products

    if (showFavoritesOnly) {
      result = result.filter((p) => favorites.has(p.id))
    }

    if (selectedCategory) {
      result = result.filter((p) => p.category?.id === selectedCategory)
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.design.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q)
      )
    }

    return result
  }, [products, selectedCategory, search, showFavoritesOnly, favorites])

  function toggleFavorite(productId: string) {
    setFavorites((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) {
        next.delete(productId)
        toast.success('Removed from saved swatches')
      } else {
        next.add(productId)
        toast.success('Saved to swatch list')
      }
      return next
    })
  }

  function getStockInfo(product: ProductItem) {
    const total = (product.stocks || []).reduce((sum, item) => sum + item.quantity, 0)
    if (total <= 0) {
      return { label: copy.stockOut, badge: 'badge-danger', total, available: false }
    }
    if (total <= product.lowStockAt) {
      return { label: `${copy.stockLowPrefix} · ${total} ${product.unit}`, badge: 'badge-warning', total, available: true }
    }
    return { label: `${copy.stockInStockPrefix} · ${total} ${product.unit}`, badge: 'badge-success', total, available: true }
  }

  function formatPrice(product: ProductItem) {
    if (product.retailPrice == null) return copy.priceOnRequest
    return formatCurrency(product.retailPrice)
  }

  function openQuickView(product: ProductItem) {
    setSelectedProduct(product)
    setInquiryOpen(false)
    setInquirySubmitted(false)
    setInquiryForm(INITIAL_INQUIRY)
  }

  async function submitInquiry(e: FormEvent) {
    e.preventDefault()
    if (!selectedProduct) return
    setSubmittingInquiry(true)
    try {
      const res = await fetch('/api/customer-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: inquiryForm.customerName.trim(),
          customerEmail: inquiryForm.customerEmail.trim() || undefined,
          customerPhone: inquiryForm.customerPhone.trim(),
          items: [
            {
              productId: selectedProduct.id,
              quantity: Math.max(1, Number(inquiryForm.quantity) || 1),
              colorPreference: selectedProduct.color,
            },
          ],
          notes: inquiryForm.note.trim() || `Catalog inquiry for ${selectedProduct.sku}`,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Could not submit inquiry')
      }
      setInquirySubmitted(true)
      toast.success('Fabric inquiry submitted! Our team will contact you shortly.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit inquiry')
    } finally {
      setSubmittingInquiry(false)
    }
  }

  const marqueeTags = useMemo(() => {
    const names = categories.map((c) => c.name.toUpperCase())
    return names.length >= 3
      ? [...names, 'LIVE BRANCH AVAILABILITY', 'WHOLESALE & RETAIL']
      : ['PURE SILK', 'HANDLOOM COTTON', 'LINEN WEAVES', 'BRIDAL COLLECTION', 'LIVE STOCK SYNC']
  }, [categories])

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Sticky Atelier Storefront Header */}
      <header className="glass-nav sticky top-0 z-40">
        <div className="atelier-container flex h-16 items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] transition-colors hover:border-[var(--border-ink)]"
              aria-label="Back to home"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/gallery" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[var(--border-ink)] bg-[var(--primary)] font-display text-sm font-bold text-[var(--primary-fg)] shadow-[var(--shadow-brutal-sm)]">
                M
              </div>
              <div className="hidden sm:block">
                <p className="font-display text-sm font-bold leading-none">MADEENA ATELIER</p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                  Live Fabric Catalog
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Switcher (EN / SI / TA) */}
            <div
              className="hidden items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 sm:flex"
              role="group"
              aria-label="Storefront language"
            >
              <Globe2 className="ml-1.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              {STOREFRONT_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => changeLanguage(lang)}
                  className={`rounded-lg px-2 py-1 font-mono text-[11px] font-bold uppercase transition-colors ${
                    language === lang
                      ? 'bg-[var(--highlight)] text-[#111111]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {STOREFRONT_LANGUAGE_LABELS[lang]}
                </button>
              ))}
            </div>

            <ThemeToggle />

            <Link href="/customer/login" className="btn-primary btn-sm">
              <LogIn className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Customer Portal</span>
              <span className="sm:hidden">Portal</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Storefront Hero */}
      <section className="atelier-container pb-8 pt-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="badge-lime">
              <Sparkles className="h-3.5 w-3.5" />
              {copy.brandTag}
            </span>
            <h1 className="mt-4 font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em] sm:text-5xl">
              {copy.heroTitle}
            </h1>
            <p className="mt-3 text-base leading-7 text-[var(--text-secondary)]">
              {copy.heroBody}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {products.length}
              </p>
              <p className="font-mono text-[11px] uppercase text-[var(--text-muted)]">
                Live Fabrics
              </p>
            </div>
            <div className="rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-4 py-3">
              <p className="font-mono text-2xl font-bold tabular-nums text-[var(--primary)]">
                {categories.length}
              </p>
              <p className="font-mono text-[11px] uppercase text-[var(--text-muted)]">
                Collections
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Scroll-Velocity Category Ticker */}
      <KineticMarquee items={marqueeTags} baseVelocity={-2.5} variant="lime" />

      {/* Search & Filter Command Bar */}
      <section className="atelier-container py-8">
        <div className="rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[var(--surface)] p-4 shadow-[var(--shadow-brutal-sm)]">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="gallery-search"
                name="search"
                type="text"
                placeholder="Search by fabric name, SKU, color, or weave design..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-10 pr-10"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFavoritesOnly((prev) => !prev)}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] px-4 py-2 text-sm font-semibold transition-all ${
                showFavoritesOnly
                  ? 'border-[var(--border-ink)] bg-[var(--highlight)] text-[#111111]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-primary)] hover:border-[var(--border-ink)]'
              }`}
            >
              <Heart className={`h-4 w-4 ${showFavoritesOnly ? 'fill-current' : ''}`} />
              Saved ({favorites.size})
            </button>
          </div>

          {/* Category Pills */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`min-h-9 rounded-lg border px-3.5 py-1.5 text-xs font-bold transition-all ${
                selectedCategory === ''
                  ? 'border-[var(--border-ink)] bg-[var(--primary)] text-[var(--primary-fg)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:border-[var(--border-ink)] hover:text-[var(--text-primary)]'
              }`}
            >
              All Fabrics ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-bold transition-all ${
                  selectedCategory === cat.id
                    ? 'border-[var(--border-ink)] bg-[var(--primary)] text-[var(--primary-fg)]'
                    : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:border-[var(--border-ink)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: cat.color || '#1E7B59' }}
                />
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-[360px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="shimmer-skeleton h-48 w-full" />
                <div className="shimmer-skeleton mt-4 h-5 w-3/4" />
                <div className="shimmer-skeleton mt-2 h-4 w-1/2" />
                <div className="shimmer-skeleton mt-6 h-9 w-full" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
            <Layers3 className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
            <h2 className="mt-4 font-display text-2xl font-bold">No matching fabrics found</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Try clearing your search query or switching to another fabric collection.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setSelectedCategory('')
                setShowFavoritesOnly(false)
              }}
              className="btn-primary mt-6"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const images = parseImages(product.images)
              const mainImage = images[0]
              const stock = getStockInfo(product)
              const isFav = favorites.has(product.id)

              return (
                <BentoFlipCard
                  key={product.id}
                  minHeightClass="min-h-[370px]"
                  ariaLabel={`${product.name} — hover or activate to view weave specs`}
                  front={
                    <article className="flex h-full flex-col overflow-hidden rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[var(--surface)] shadow-[var(--shadow-brutal-sm)]">
                      {/* Swatch / Fabric Image */}
                      <div className="relative h-52 w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-muted)]">
                        {mainImage ? (
                          <img
                            src={mainImage}
                            alt={product.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div
                            className="flex h-full w-full flex-col items-center justify-center gap-2"
                            style={{
                              background: `linear-gradient(135deg, ${product.colorHex || '#1E7B59'}30 0%, ${product.colorHex || '#1E7B59'}75 100%)`,
                            }}
                          >
                            <div
                              className="h-14 w-14 rounded-2xl border-2 border-[#111111] shadow-[var(--shadow-brutal-sm)]"
                              style={{ backgroundColor: product.colorHex || '#1E7B59' }}
                            />
                            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
                              {product.color}
                            </span>
                          </div>
                        )}

                        <span className={`absolute left-3 top-3 ${stock.badge}`}>
                          {stock.label}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleFavorite(product.id)
                          }}
                          aria-label={isFav ? copy.removeFavoriteLabel : copy.saveSwatchLabel}
                          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-ink)] bg-[var(--surface)]/95 text-[var(--text-primary)] transition-transform hover:scale-105"
                        >
                          <Heart
                            className={`h-4 w-4 ${isFav ? 'fill-red-500 text-red-500' : ''}`}
                          />
                        </button>
                      </div>

                      {/* Card Body */}
                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                              {product.category?.name || copy.atelierFallback}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--text-muted)]">
                              <RotateCw className="h-3 w-3" /> {copy.flipLabel}
                            </span>
                          </div>
                          <h3 className="mt-1 line-clamp-1 font-display text-lg font-bold text-[var(--text-primary)]">
                            {product.name}
                          </h3>
                          <p className="mt-1 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-[var(--border-ink)]"
                              style={{ backgroundColor: product.colorHex || '#1E7B59' }}
                            />
                            <span className="truncate">
                              {[product.color, product.design].filter(Boolean).join(' · ') || copy.standardWeaveFallback}
                            </span>
                          </p>
                        </div>

                        <div className="mt-4 flex items-end justify-between border-t border-[var(--border)] pt-3">
                          <div>
                            {product.retailPrice != null && product.unit ? (
                              <p className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                                {copy.perLabel} {product.unit}
                              </p>
                            ) : (
                              <p className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                                {copy.pricingLabel}
                              </p>
                            )}
                            <p className="font-mono text-base font-bold tabular-nums text-[var(--text-primary)]">
                              {formatPrice(product)}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {product.sku}
                          </span>
                        </div>
                      </div>
                    </article>
                  }
                  back={
                    <div className="flex h-full flex-col justify-between rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[#111111] p-5 text-[#F5F5F0] shadow-[var(--shadow-brutal-sm)] dark:bg-[#1C1F1C]">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-[var(--highlight)] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#111111]">
                            {product.sku}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--highlight)]">
                            {stock.available ? copy.badgeAvailable : copy.badgeOut}
                          </span>
                        </div>

                        <h3 className="mt-3 font-display text-xl font-bold text-white">
                          {product.name}
                        </h3>
                        <p className="mt-2 line-clamp-3 text-xs leading-6 text-[#C4C4BC]">
                          {product.description ||
                            copy.fabricDescriptionTemplate(product.color, product.design || copy.collectionFallback)}
                        </p>

                        <dl className="mt-4 grid grid-cols-2 gap-2 font-mono text-xs">
                          <div className="rounded-lg bg-white/10 p-2.5">
                            <dt className="text-[10px] opacity-70">{copy.tileCategory}</dt>
                            <dd className="mt-0.5 truncate font-semibold text-white">
                              {product.design || '—'}
                            </dd>
                          </div>
                          <div className="rounded-lg bg-white/10 p-2.5">
                            <dt className="text-[10px] opacity-70">{copy.tileStock}</dt>
                            <dd className="mt-0.5 font-semibold tabular-nums text-white">
                              {stock.total} {product.unit}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openQuickView(product)
                          }}
                          className="btn-lime flex-1 py-2.5 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect &amp; Inquire
                        </button>
                      </div>
                    </div>
                  }
                />
              )
            })}
          </div>
        )}
      </section>

      {/* Quick View + Direct Order Inquiry Modal */}
      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="modal-overlay"
            onClick={() => setSelectedProduct(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.22, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-[1.5px] border-[var(--border-ink)] bg-[var(--surface)] text-[var(--text-primary)] shadow-[var(--shadow-lg)]"
            >
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-ink)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="grid sm:grid-cols-2">
                {/* Left Visual */}
                <div className="relative min-h-[240px] border-b border-[var(--border)] bg-[var(--surface-muted)] sm:border-b-0 sm:border-r">
                  {parseImages(selectedProduct.images)[0] ? (
                    <img
                      src={parseImages(selectedProduct.images)[0]}
                      alt={selectedProduct.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 p-6"
                      style={{
                        background: `linear-gradient(135deg, ${selectedProduct.colorHex || '#1E7B59'}35, ${selectedProduct.colorHex || '#1E7B59'}80)`,
                      }}
                    >
                      <div
                        className="h-20 w-20 rounded-2xl border-2 border-[#111111] shadow-[var(--shadow-brutal)]"
                        style={{ backgroundColor: selectedProduct.colorHex || '#1E7B59' }}
                      />
                      <span className="font-mono text-xs font-bold uppercase">
                        {selectedProduct.color}
                      </span>
                    </div>
                  )}
                </div>

                {/* Right Details / Inquiry Form */}
                <div className="p-6">
                  {inquirySubmitted ? (
                    <div className="flex h-full flex-col items-center justify-center py-6 text-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--positive-tint)] text-[var(--positive)]">
                        <CheckCircle2 className="h-6 w-6" />
                      </div>
                      <h3 className="mt-4 font-display text-xl font-bold">Inquiry Sent</h3>
                      <p className="mt-2 text-sm text-[var(--text-secondary)]">
                        We received your request for <strong>{selectedProduct.name}</strong>. Our
                        sales desk will confirm stock &amp; pricing shortly.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(null)}
                        className="btn-primary mt-6 w-full"
                      >
                        Back to Catalog
                      </button>
                    </div>
                  ) : inquiryOpen ? (
                    <form onSubmit={submitInquiry} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold">Request Fabric Quote</h3>
                        <button
                          type="button"
                          onClick={() => setInquiryOpen(false)}
                          className="text-xs font-semibold text-[var(--primary)] hover:underline"
                        >
                          ← Back
                        </button>
                      </div>
                      <input
                        required
                        className="input"
                        placeholder="Your full name *"
                        value={inquiryForm.customerName}
                        onChange={(e) =>
                          setInquiryForm((f) => ({ ...f, customerName: e.target.value }))
                        }
                      />
                      <input
                        required
                        className="input"
                        placeholder="Phone / WhatsApp number *"
                        value={inquiryForm.customerPhone}
                        onChange={(e) =>
                          setInquiryForm((f) => ({ ...f, customerPhone: e.target.value }))
                        }
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="email"
                          className="input"
                          placeholder="Email (optional)"
                          value={inquiryForm.customerEmail}
                          onChange={(e) =>
                            setInquiryForm((f) => ({ ...f, customerEmail: e.target.value }))
                          }
                        />
                        <input
                          type="number"
                          min="1"
                          required
                          className="input font-mono"
                          placeholder={`Qty (${selectedProduct.unit})`}
                          value={inquiryForm.quantity}
                          onChange={(e) =>
                            setInquiryForm((f) => ({ ...f, quantity: e.target.value }))
                          }
                        />
                      </div>
                      <textarea
                        rows={2}
                        className="input"
                        placeholder="Color notes, delivery branch, or wholesale inquiry..."
                        value={inquiryForm.note}
                        onChange={(e) => setInquiryForm((f) => ({ ...f, note: e.target.value }))}
                      />
                      <button
                        type="submit"
                        disabled={submittingInquiry}
                        className="btn-primary w-full"
                      >
                        <Send className="h-4 w-4" />
                        {submittingInquiry ? 'Submitting...' : 'Submit Inquiry'}
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                          {selectedProduct.category?.name || copy.atelierFallback} · {selectedProduct.sku}
                        </span>
                        <h2 className="mt-1 font-display text-2xl font-bold">
                          {selectedProduct.name}
                        </h2>
                        <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
                          {formatPrice(selectedProduct)}{' '}
                          <span className="text-xs font-normal text-[var(--text-muted)]">
                            / {selectedProduct.unit}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className={getStockInfo(selectedProduct).badge}>
                          <PackageCheck className="h-3.5 w-3.5" />
                          {getStockInfo(selectedProduct).label}
                        </span>
                        <span className="badge-gray">{copy.designLabel}: {selectedProduct.design}</span>
                      </div>

                      {selectedProduct.description && (
                        <p className="text-sm leading-6 text-[var(--text-secondary)]">
                          {selectedProduct.description}
                        </p>
                      )}

                      <div className="space-y-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => setInquiryOpen(true)}
                          className="btn-primary w-full"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Request Quote / Order
                        </button>
                        <Link href="/customer/products" className="btn-secondary w-full">
                          Open in Customer Cart
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
