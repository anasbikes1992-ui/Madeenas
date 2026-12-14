import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { POST as assignTagPOST } from '@/app/api/rfid/tags/route'

vi.mock('@/lib/api-auth', () => ({
  getApiUser: vi.fn(() =>
    Promise.resolve({ id: 'user-1', role: 'ADMIN', locationId: 'loc-1' })
  ),
}))

vi.mock('@/lib/audit', () => ({
  logActivity: vi.fn(() => Promise.resolve()),
}))

vi.mock('@/lib/db', () => ({
  prisma: {
    rfidTag: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    },
    productVariant: {
      findUnique: vi.fn(),
    },
  },
}))

import { prisma } from '@/lib/db'

const variant = {
  id: 'variant-1',
  isActive: true,
  sku: 'E2E-SKU',
  product: { name: 'Test Product' },
}

function postRequest(body: unknown) {
  return new NextRequest('http://localhost/api/rfid/tags', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('POST /api/rfid/tags', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(prisma.rfidTag.findUnique as any).mockResolvedValue(null)
    ;(prisma.productVariant.findUnique as any).mockResolvedValue(variant)
  })

  it('binds to the oldest PENDING tag for the batch when one exists', async () => {
    ;(prisma.rfidTag.findFirst as any).mockResolvedValue({
      id: 'tag-pending-1',
      note: null,
    })
    ;(prisma.rfidTag.update as any).mockResolvedValue({
      id: 'tag-pending-1',
      epc: 'EPC123',
      variant,
    })

    const res = await assignTagPOST(
      postRequest({ epc: 'epc123', variantId: variant.id, batchRef: 'GRN-1' })
    )

    expect(res.status).toBe(201)
    expect(prisma.rfidTag.update).toHaveBeenCalled()
    expect(prisma.rfidTag.create).not.toHaveBeenCalled()
  })

  it('rejects a scan once a batch has no PENDING tags left for the variant', async () => {
    ;(prisma.rfidTag.findFirst as any).mockResolvedValue(null)
    ;(prisma.rfidTag.count as any).mockResolvedValue(10) // batch exists, fully scanned

    const res = await assignTagPOST(
      postRequest({ epc: 'EPC999', variantId: variant.id, batchRef: 'GRN-1' })
    )
    const json = await res.json()

    expect(res.status).toBe(409)
    expect(json.error.code).toBe('BATCH_QUOTA_EXCEEDED')
    expect(prisma.rfidTag.create).not.toHaveBeenCalled()
  })

  it('still allows ad-hoc tagging under a batchRef that was never pre-generated', async () => {
    ;(prisma.rfidTag.findFirst as any).mockResolvedValue(null)
    ;(prisma.rfidTag.count as any).mockResolvedValue(0) // batchRef never used
    ;(prisma.rfidTag.create as any).mockResolvedValue({
      id: 'tag-new-1',
      epc: 'EPC777',
      variant,
    })

    const res = await assignTagPOST(
      postRequest({ epc: 'EPC777', variantId: variant.id, batchRef: 'AD-HOC-1' })
    )

    expect(res.status).toBe(201)
    expect(prisma.rfidTag.create).toHaveBeenCalled()
  })
})
