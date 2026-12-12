import type { Metadata, Viewport } from 'next'
import { Space_Grotesk, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google'
import Providers from '@/components/Providers'
import OfflineStatus from '@/components/OfflineStatus'
import './globals.css'

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
})

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'Madeena Textiles — Fabric Commerce, Inventory & RFID Operations',
    template: '%s | Madeena Textiles',
  },
  description:
    'Browse live fabric collections, run multi-branch textile inventory, 18% VAT point-of-sale, credit ledgers, and UHF RFID stock audits in one unified atelier platform.',
  manifest: '/manifest.json',
  keywords: [
    'Madeena Textiles',
    'textile inventory management',
    'Sri Lanka fabric wholesale',
    'UHF RFID textile tracking',
    'textile POS',
    'fabric storefront',
  ],
  authors: [{ name: 'Madeena Textiles' }],
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    siteName: 'Madeena Textiles',
    title: 'Madeena Textiles — Fabric Commerce, Inventory & RFID Operations',
    description:
      'Every bolt, every branch, every sale — woven into one live ledger. Wholesale & retail fabric catalog, POS, transfers, and UHF RFID stock control.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Madeena Textiles — Fabric Commerce & Inventory Operations',
    description:
      'Wholesale & retail fabric catalog, multi-warehouse stock transfers, 18% VAT POS, and UHF RFID inventory tracking.',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F6F0' },
    { media: '(prefers-color-scheme: dark)', color: '#101110' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} font-sans`}
      suppressHydrationWarning
    >
      <body className="relative min-h-screen overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)] antialiased">
        <Providers>
          {children}
          <OfflineStatus />
        </Providers>
      </body>
    </html>
  )
}
