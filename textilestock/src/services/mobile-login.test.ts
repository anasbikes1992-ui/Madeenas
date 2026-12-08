import { describe, it, expect, vi, beforeEach } from 'vitest'
import bcrypt from 'bcryptjs'

const mockFindFirst = vi.fn()
vi.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findFirst: (...args: unknown[]) => mockFindFirst(...args),
    },
  },
}))

vi.mock('@/lib/rate-limit', () => ({
  limitRequestsAsync: vi.fn().mockResolvedValue({ success: true }),
}))

vi.mock('@/lib/mobile-auth', () => ({
  signMobileToken: vi.fn().mockResolvedValue('mock-jwt-token'),
}))

import { POST, isRoleAllowedForMode } from '@/app/api/mobile/login/route'

describe('Mobile Login Route & Auth Guard', () => {
  const passwordHash = bcrypt.hashSync('12345678', 10)
  const superAdminUser = {
    id: 'cmp3ypc5o0004xe3mbcjpc1nc',
    email: 'anasbikes1992@gmail.com',
    name: 'Anas (Super Admin)',
    password: passwordHash,
    role: 'SUPER_ADMIN',
    isActive: true,
    locationId: null,
    location: null,
  }

  beforeEach(() => {
    mockFindFirst.mockReset()
  })

  it('logs in anasbikes1992@gmail.com / 12345678 in staff mode', async () => {
    mockFindFirst.mockResolvedValue(superAdminUser)
    const req = new Request('http://localhost:3001/api/mobile/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'anasbikes1992@gmail.com',
        password: '12345678',
        mode: 'staff',
      }),
    })

    const res = await POST(req)
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.success).toBe(true)
    expect(json.data.token).toBe('mock-jwt-token')
    expect(json.data.user.role).toBe('SUPER_ADMIN')
  })

  it('handles Android keyboard auto-capitalized & whitespace-padded email case-insensitively', async () => {
    mockFindFirst.mockResolvedValue(superAdminUser)
    const req = new Request('http://localhost:3001/api/mobile/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: '  AnasBikes1992@Gmail.com  ',
        password: '12345678',
        mode: 'staff',
      }),
    })

    const res = await POST(req)
    expect(res.status).toBe(200)
    expect(mockFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          email: { equals: 'AnasBikes1992@Gmail.com', mode: 'insensitive' },
        },
      })
    )
  })

  it('returns 400 BAD_REQUEST instead of 500 on truncated/empty JSON body', async () => {
    const req = new Request('http://localhost:3001/api/mobile/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    })

    const res = await POST(req)
    const json = await res.json()
    expect(res.status).toBe(400)
    expect(json.error.code).toBe('BAD_REQUEST')
  })

  it('returns 403 ROLE_MODE_MISMATCH if SUPER_ADMIN tries Customer Login tab', async () => {
    mockFindFirst.mockResolvedValue(superAdminUser)
    const req = new Request('http://localhost:3001/api/mobile/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'anasbikes1992@gmail.com',
        password: '12345678',
        mode: 'customer',
      }),
    })

    const res = await POST(req)
    const json = await res.json()
    expect(res.status).toBe(403)
    expect(json.error.code).toBe('ROLE_MODE_MISMATCH')
  })

  it('returns 401 INVALID_CREDENTIALS on wrong password', async () => {
    mockFindFirst.mockResolvedValue(superAdminUser)
    const req = new Request('http://localhost:3001/api/mobile/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'anasbikes1992@gmail.com',
        password: 'wrong-password',
        mode: 'staff',
      }),
    })

    const res = await POST(req)
    expect(res.status).toBe(401)
  })

  it('validates role-mode matrix accurately', () => {
    expect(isRoleAllowedForMode('SUPER_ADMIN', 'staff')).toBe(true)
    expect(isRoleAllowedForMode('CUSTOMER', 'customer')).toBe(true)
    expect(isRoleAllowedForMode('CUSTOMER', 'staff')).toBe(false)
    expect(isRoleAllowedForMode('SHOP_STAFF', 'customer')).toBe(false)
  })
})
