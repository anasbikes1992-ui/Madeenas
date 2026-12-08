import { describe, it, expect } from 'vitest'
import { assertLocationAccess, LocationAccessError } from '@/services/stock.service'
import { hasPermission } from '@/lib/permissions'

describe('MADEENA RFID & Stock Access Controls', () => {
  it('allows ADMIN and MANAGER to access any location', () => {
    expect(() => assertLocationAccess({ role: 'ADMIN', locationId: 'loc-1' }, 'loc-2')).not.toThrow()
    expect(() => assertLocationAccess({ role: 'MANAGER', locationId: null }, 'loc-2')).not.toThrow()
  })

  it('restricts SHOP_STAFF and STORE_KEEPER to their assigned location', () => {
    expect(() => assertLocationAccess({ role: 'SHOP_STAFF', locationId: 'loc-1' }, 'loc-1')).not.toThrow()
    expect(() => assertLocationAccess({ role: 'SHOP_STAFF', locationId: 'loc-1' }, 'loc-2')).toThrow(LocationAccessError)
    expect(() => assertLocationAccess({ role: 'STORE_KEEPER', locationId: null }, 'loc-1')).toThrow(LocationAccessError)
  })

  it('grants rfid.scan and stock.audit to operational roles and restricts rfid.manage', () => {
    expect(hasPermission('SHOP_STAFF', 'rfid.scan')).toBe(true)
    expect(hasPermission('SHOP_STAFF', 'stock.audit')).toBe(true)
    expect(hasPermission('SHOP_STAFF', 'rfid.manage')).toBe(false)
    expect(hasPermission('STORE_KEEPER', 'rfid.manage')).toBe(true)
  })
})
