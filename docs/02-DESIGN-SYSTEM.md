# 02 · Design System — Kinetic Atelier (v4.0)

Madeena Textiles uses the **Kinetic Marquee & Bento Flip (Neo-Brutalist Atelier)** design language across Web (Next.js 16 + Tailwind v4 + Framer Motion) and Mobile (Flutter 3 + Material 3).

---

## 1. Color System (60 · 25 · 10 · 5 Discipline)

All pairs are verified to meet or exceed **WCAG 2.1 AA** contrast ratios.

| Token | Share | Light Mode ("Raw Paper") | Dark Mode ("Graphite") | Role |
|---|---|---|---|---|
| `--bg` | 60% | `#F7F6F0` Raw Paper | `#101110` Graphite | Primary page canvas |
| `--surface` | — | `#FFFFFF` Atelier White | `#181A18` Carbon Card | Cards, forms, tables, modals |
| `--surface-muted` | — | `#EFECE3` Woven Stone | `#222522` Charcoal | Subtle fills, table headers, hover states |
| `--text-primary` | 25% | `#111111` Jet Black | `#F5F5F0` Off-White | Headings, body ink, neo-brutalist outlines |
| `--text-secondary` | — | `#4A4A46` Slate Ink | `#B8B8B0` Stone Ink | Subcopy, secondary labels |
| `--text-muted` | — | `#6E6E68` Graphite Gray | `#85857E` Ash Gray | Placeholders, metadata |
| `--primary` | 10% | `#1E7B59` Botanical | `#34D399` Mint Pulse | Primary CTAs, active nav (`5.2:1` light / `10.6:1` dark) |
| `--primary-fg` | — | `#FFFFFF` | `#101110` | Foreground text on `--primary` |
| `--highlight` | 5% | `#D9F27E` Acid Lime | `#B8E635` Volt Highlight | Promo badges, status pills, 3D accents (always `#111111` ink) |
| `--positive` | — | `#1E7B59` | `#34D399` | Healthy stock, profit, settled credit |
| `--warning` | — | `#B45309` | `#FBBF24` | Low stock, pending approvals |
| `--negative` | — | `#C8322B` | `#F87171` | Out of stock, variance disputes, errors |

---

## 2. Typography Stack

| Role | Font Family | CSS Variable | Usage |
|---|---|---|---|
| **Display / Headings** | `Space Grotesk` (500, 600, 700) | `--font-display` | Page titles, hero H1, Bento headers (`tracking: -0.03em`) |
| **UI / Body** | `Plus Jakarta Sans` (400–700) | `--font-sans` | Paragraphs, navigation, forms, tables |
| **Data / Mono** | `JetBrains Mono` (400–600) | `--font-mono` | SKUs, RFID EPCs, receipt numbers, `LKR` currency (`tabular-nums`) |

---

## 3. Kinetic Motion Components

### `KineticMarquee` (`src/components/atelier/KineticMarquee.tsx`)
- Infinite horizontal ticker driven by Framer Motion (`useScroll` + `useVelocity` + `useSpring` + `useAnimationFrame`).
- Accelerates smoothly when scrolling and reverses direction on upward scroll.
- Pauses on pointer hover and freezes cleanly when `prefers-reduced-motion: reduce` is enabled.

### `BentoFlipCard` (`src/components/atelier/BentoFlipCard.tsx`)
- Enforces strict 3D perspective isolation (`perspective: 1100px` on parent container; `transform-style: preserve-3d` on inner rotating card; `backface-visibility: hidden` on front and back faces).
- Uses additive hover + click-pin state (`flipped = hovered || pinned`) so clicking a hovered card pins it open rather than unflipping it, and supports keyboard `Enter` / `Space` activation.
- Automatically degrades to an instant non-3D swap under `prefers-reduced-motion`.

---

## 4. Synchronized Sources of Truth

1. **Figma W3C Tokens:** `design-tokens/figma-variables.json`
2. **Web Tokens & CSS:** `textilestock/design-tokens/theme.json`, `textilestock/tailwind.config.ts`, `textilestock/src/app/globals.css`
3. **Flutter Mobile Theme:** `textilestock_mobile/lib/core/theme/app_colors.dart`, `textilestock_mobile/lib/core/theme/app_theme.dart`
