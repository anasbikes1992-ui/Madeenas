'use client'

import { useSession } from 'next-auth/react'
import { useEffect, useState, useCallback } from 'react'
import { toast } from 'sonner'
import { motion } from 'framer-motion'
import { formatCurrency } from '@/lib/tax'
import { ProductCardSkeleton } from '@/components/shared/LoadingSkeleton'
import { Pagination } from '@/components/shared/Pagination'
import { Search, SlidersHorizontal, X, ShoppingCart, Minus, Plus, Layers3 } from 'lucide-react'

const PAGE_LIMIT = 12

interface Category {
  id: string
  name: string
  slug: string
  color: string
  icon?: string | null
  _count?: { products: number }
}

interface VariantItem {
  id: string
  variantId: string
  productId: string
  name: string
  sku: string
  colorName: string
  colorHex: string
  unit: string
  retailPrice: number | null
  totalStock: number
  description?: string | null
  category?: { name: string; color: string; icon?: string | null } | null
}

function stockBadge(item: VariantItem) {
  if (item.totalStock <= 0) return { label: 'Out of stock', cls: 'badge-danger' }
  if (item.totalStock <= 10) return { label: 'Low stock', cls: 'badge-warning' }
  return { label: 'In stock', cls: 'badge-success' }
}

function ProductModal({
  item,
  onClose,
  onAddToCart,
  adding,
}: {
  item: VariantItem
  onClose: () => void
  onAddToCart: (variantId: string, qty: number) => Promise<boolean>
  adding: boolean
}) {
  const [qty, setQty] = useState(1)
  const price = item.retailPrice ?? 0
  const canBuy = price > 0 && item.totalStock > 0

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="surface-card relative w-full max-w-lg overflow-hidden"
      >
        <div
          className="relative flex h-44 flex-col items-center justify-center gap-2 border-b border-[var(--border)]"
          style={{ background: `linear-gradient(135deg, ${item.colorHex}28, ${item.colorHex}78)` }}
        >
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#111111] shadow-[var(--shadow-brutal-sm)]"
            style={{ backgroundColor: item.colorHex || '#1E7B59' }}
          >
            <Layers3 className="h-7 w-7 text-white drop-shadow-sm" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 h-10 w-10 rounded-full bg-[var(--surface)]/90 hover:bg-[var(--surface)] flex items-center justify-center shadow-sm"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <h2 className="text-xl font-black">{item.name}</h2>
            <p className="mt-1 flex items-center gap-2 text-sm text-[var(--text-muted)]">
              <span className="h-3.5 w-3.5 rounded-full border border-[var(--border)]" style={{ background: item.colorHex }} />
              {item.colorName} · <span className="font-mono text-xs">{item.sku}</span>
            </p>
          </div>

          {item.description && <p className="text-sm text-[var(--text-muted)] leading-relaxed">{item.description}</p>}

          <div className="rounded-xl bg-[var(--surface-muted)] p-4 flex items-center justify-between">
            {price > 0 ? (
              <>
                <div>
                  <p className="text-2xl font-black tabular-nums text-[var(--primary)]">{formatCurrency(price)}</p>
                  <p className="text-xs text-[var(--text-muted)]">per {item.unit} · VAT added at checkout</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[var(--text-muted)]">Line total</p>
                  <p className="text-lg font-bold tabular-nums">{formatCurrency(price * qty)}</p>
                </div>
              </>
            ) : (
              <p className="text-sm font-semibold text-[var(--text-muted)]">Price on request — contact us to order.</p>
            )}
          </div>

          {canBuy ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-[var(--border)] rounded-xl overflow-hidden">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} className="w-12 h-12 flex items-center justify-center hover:bg-[var(--surface-muted)] disabled:opacity-40" aria-label="Decrease quantity">
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-14 text-center h-12 bg-transparent text-sm font-bold tabular-nums focus:outline-none"
                  aria-label="Quantity"
                />
                <button type="button" onClick={() => setQty((q) => q + 1)} className="w-12 h-12 flex items-center justify-center hover:bg-[var(--surface-muted)]" aria-label="Increase quantity">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => void onAddToCart(item.variantId, qty).then((ok) => ok && onClose())}
                disabled={adding}
                className="btn-primary flex-1 h-12 flex items-center justify-center gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                {adding ? 'Adding…' : `Add ${qty} to Cart`}
              </button>
            </div>
          ) : (
            <p className="text-sm text-[var(--text-muted)] italic">
              {item.totalStock <= 0 ? 'Currently out of stock.' : 'This item cannot be ordered online yet.'}
            </p>
          )}
        </div>
      </motion.div>
    </div>
  )
}

export default function ProductsPage() {
  const { status } = useSession()

  const [items, setItems] = useState<VariantItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [addingToCart, setAddingToCart] = useState<string | null>(null)
  const [selected, setSelected] = useState<VariantItem | null>(null)

  const totalPages = Math.ceil(total / PAGE_LIMIT)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ flat: '1', page: String(page), limit: String(PAGE_LIMIT) })
      if (search) params.set('search', search)
      if (selectedCategory) params.set('category', selectedCategory)
      const res = await fetch(`/api/gallery?${params}`)
      if (!res.ok) throw new Error('bad response')
      const data = await res.json()
      setItems(data.products ?? [])
      setTotal(data.total ?? 0)
      setCategories(data.categories ?? [])
    } catch {
      toast.error('Failed to load products')
    } finally {
      setLoading(false)
    }
  }, [page, search, selectedCategory])

  useEffect(() => {
    if (status === 'authenticated') void loadProducts()
  }, [status, loadProducts])

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput)
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [searchInput])

  const handleAddToCart = async (variantId: string, quantity = 1): Promise<boolean> => {
    setAddingToCart(variantId)
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId, quantity }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || 'Failed to add to cart')
      }
      toast.success('Added to cart')
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add to cart')
      return false
    } finally {
      setAddingToCart(null)
    }
  }

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--border)] border-t-[var(--primary)]" />
      </div>
    )
  }

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight">Product Catalog</h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">
              {total > 0 ? `${total} products available` : 'Browse our collection'}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="search"
              placeholder="Search name or colour…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="input pl-9"
              aria-label="Search products"
            />
          </div>
        </div>

        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 custom-scrollbar">
            <SlidersHorizontal className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            <button
              type="button"
              onClick={() => { setSelectedCategory(''); setPage(1) }}
              className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold border transition-all ${
                !selectedCategory
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                type="button"
                key={cat.id}
                onClick={() => { setSelectedCategory(cat.slug); setPage(1) }}
                className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold border transition-all ${
                  selectedCategory === cat.slug
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                    : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                }`}
              >
                {cat.icon && <span className="text-xs">{cat.icon}</span>}
                {cat.name}
                <span className="text-xs opacity-70">({cat._count?.products ?? 0})</span>
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {[...Array(PAGE_LIMIT)].map((_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : items.length === 0 ? (
          <div className="surface-card text-center py-16">
            <h3 className="font-bold mb-1">No products found</h3>
            <p className="text-sm text-[var(--text-muted)]">
              {search || selectedCategory ? 'Try adjusting your search or filters.' : 'No products are available right now.'}
            </p>
            {(search || selectedCategory) && (
              <button
                type="button"
                onClick={() => { setSearchInput(''); setSearch(''); setSelectedCategory(''); setPage(1) }}
                className="mt-4 btn-secondary"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {items.map((item, index) => {
              const price = item.retailPrice ?? 0
              const badge = stockBadge(item)
              const canBuy = price > 0 && item.totalStock > 0
              return (
                <motion.div
                  key={item.variantId}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, delay: Math.min(index, 6) * 0.035, ease: [0.22, 1, 0.36, 1] }}
                  className="surface-card flex flex-col overflow-hidden group hover:-translate-y-0.5 transition-transform"
                >
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="h-36 flex items-center justify-center text-5xl relative focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    style={{ background: `linear-gradient(135deg, ${item.colorHex}33, ${item.colorHex}77)` }}
                    aria-label={`View details for ${item.name} ${item.colorName}`}
                  >
                    <span aria-hidden>{item.category?.icon ?? '🧵'}</span>
                  </button>

                  <div className="p-4 flex flex-col flex-1 gap-2">
                    <div>
                      <button type="button" onClick={() => setSelected(item)} className="text-left font-bold leading-snug line-clamp-2 hover:text-[var(--primary)] transition-colors">
                        {item.name}
                      </button>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <span className="h-3 w-3 rounded-full border border-[var(--border)]" style={{ background: item.colorHex }} />
                        {item.colorName}
                      </p>
                    </div>
                    <span className={`self-start ${badge.cls}`}>{badge.label}</span>

                    <div className="mt-auto pt-3 border-t border-[var(--border)]">
                      <div className="mb-3">
                        {price > 0 ? (
                          <>
                            <p className="text-base font-black tabular-nums text-[var(--primary)]">{formatCurrency(price)}</p>
                            <p className="text-xs text-[var(--text-muted)]">per {item.unit}</p>
                          </>
                        ) : (
                          <p className="text-sm font-medium text-[var(--text-muted)]">Contact for price</p>
                        )}
                      </div>
                      {canBuy ? (
                        <button
                          type="button"
                          onClick={() => void handleAddToCart(item.variantId, 1)}
                          disabled={addingToCart === item.variantId}
                          className="btn-primary w-full h-11 text-sm flex items-center justify-center gap-1.5"
                        >
                          <ShoppingCart className="w-4 h-4" />
                          {addingToCart === item.variantId ? 'Adding…' : 'Add to Cart'}
                        </button>
                      ) : (
                        <button type="button" onClick={() => setSelected(item)} className="btn-secondary w-full h-11 text-sm">
                          View Details
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}

        {totalPages > 1 && (
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
            total={total}
            limit={PAGE_LIMIT}
            className="pt-4"
          />
        )}
      </div>

      {selected && (
        <ProductModal
          item={selected}
          onClose={() => setSelected(null)}
          onAddToCart={handleAddToCart}
          adding={addingToCart === selected.variantId}
        />
      )}
    </>
  )
}
