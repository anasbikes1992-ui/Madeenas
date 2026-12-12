import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/db', () => ({ prisma: {} }))
vi.mock('@/services/sales.service', () => ({ createSaleInTx: vi.fn(), SALE_TX_OPTIONS: {} }))
vi.mock('@/lib/settings', () => ({ getVatRate: vi.fn(async () => 18), getRetailMarkup: vi.fn(async () => 1.2) }))
vi.mock('@/lib/doc-number', () => ({ nextDocNumber: vi.fn() }))

import { isOrderOwnedByUser, validateStatusTransition } from './orders.service'
import { StockService } from './stock.service'

describe('isOrderOwnedByUser', () => {
  it('matches orderedBy (User.id) — the field checkout actually writes', () => {
    expect(isOrderOwnedByUser({ orderedBy: 'u1', customerId: 'c9' }, { id: 'u1' })).toBe(true)
  })
  it('falls back to customer e-mail, case-insensitive', () => {
    expect(
      isOrderOwnedByUser({ orderedBy: null, customerId: 'c9', customer: { email: 'A@B.com' } }, { id: 'u1', email: 'a@b.COM' })
    ).toBe(true)
  })
  it('rejects other users', () => {
    expect(isOrderOwnedByUser({ orderedBy: 'u2', customerId: 'c2' }, { id: 'u1', email: 'x@y.z' })).toBe(false)
  })
})

describe('validateStatusTransition', () => {
  it('allows PENDING → APPROVED and PENDING → CANCELLED', () => {
    expect(() => validateStatusTransition('PENDING', 'APPROVED')).not.toThrow()
    expect(() => validateStatusTransition('PENDING', 'CANCELLED')).not.toThrow()
  })
  it('blocks re-approving delivered/cancelled orders', () => {
    expect(() => validateStatusTransition('DELIVERED', 'APPROVED')).toThrow()
    expect(() => validateStatusTransition('CANCELLED', 'APPROVED')).toThrow()
  })
  it('blocks cancelling a delivered or shipped order', () => {
    expect(() => validateStatusTransition('DELIVERED', 'CANCELLED')).toThrow()
    expect(() => validateStatusTransition('SHIPPED', 'CANCELLED')).toThrow()
  })
})

describe('StockService quantity guards', () => {
  const tx = {} as never
  const base = { variantId: 'v', locationId: 'l', actorId: 'a', action: 'T', entity: 'E', entityId: '1' }

  it.each([-5, 0, NaN, Infinity])('decrementGuarded rejects qty %s', async (quantity) => {
    await expect(StockService.decrementGuarded(tx, { ...base, quantity })).rejects.toThrow(/positive/)
  })
  it.each([-5, 0, NaN])('incrementUpsert rejects qty %s (no negative stock minting)', async (quantity) => {
    await expect(StockService.incrementUpsert(tx, { ...base, quantity })).rejects.toThrow(/positive/)
  })
})
