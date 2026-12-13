import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { computeRetailPrice } from '@/lib/pricing'
import { getRetailMarkup, getCurrency } from '@/lib/settings'
import { num } from '@/lib/money'

/**
 * Public, unauthenticated CSV feed for Meta Commerce Manager's "Scheduled
 * feed" data source — https://www.facebook.com/business/help/120325381656392
 * One row per variant (a colour is what a customer actually orders), same
 * as the storefront's `flat=1` gallery view. Meta re-fetches this URL on a
 * schedule set in Commerce Manager; nothing here needs to be configured on
 * our side beyond handing out this URL and keeping WHATSAPP/FB env flags
 * out of it (this feed needs no credentials to read).
 */
function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export async function GET() {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '')

  const [products, markup, currency] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      include: {
        category: true,
        variants: {
          where: { isActive: true },
          include: { stocks: { select: { quantity: true } } },
        },
      },
    }),
    getRetailMarkup(),
    getCurrency(),
  ])

  const header = [
    'id',
    'title',
    'description',
    'availability',
    'condition',
    'price',
    'link',
    'image_link',
    'brand',
    'inventory',
  ]

  const rows: string[][] = []
  for (const product of products) {
    const image = product.images?.[0] ?? ''
    for (const variant of product.variants) {
      const retailPrice = computeRetailPrice(variant.costPrice, markup)
      if (retailPrice === null) continue // unpriced variants can't be sold through the catalogue

      const totalStock = variant.stocks.reduce((sum, s) => sum + num(s.quantity), 0)
      const title = `${product.name} - ${variant.colorName}`
      const link = appUrl ? `${appUrl}/gallery?variant=${variant.id}` : `/gallery?variant=${variant.id}`

      rows.push([
        variant.id,
        title,
        product.description ?? title,
        totalStock > 0 ? 'in stock' : 'out of stock',
        'new',
        `${retailPrice.toFixed(2)} ${currency}`,
        link,
        image,
        'Madeena Textiles',
        String(Math.max(0, Math.floor(totalStock))),
      ])
    }
  }

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => csvEscape(String(cell))).join(','))
    .join('\n')

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Cache-Control': 'public, max-age=1800',
    },
  })
}
