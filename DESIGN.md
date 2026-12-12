# Madeena Textiles — "Kinetic Atelier" Design System (v4.0)

**Aesthetic Direction:** **Kinetic Marquee & Bento Flip (Neo-Brutalist Atelier)** — architectural raw-paper warmth paired with crisp jet-black structure, botanical emerald primary actions, acid-lime highlights, scroll-velocity-reactive marquees, and 3D perspective Bento flip cards.

Engineered across **Next.js 16 (Tailwind v4 + Framer Motion)** and **Figma W3C Design Tokens** (with Flutter Material 3 parity queued for Phase 2).

---

## 1. Visual & UX Principles

1. **60 · 25 · 10 · 5 Color Discipline (WCAG AA/AAA Verified):**
   - **60% Canvas:** Raw Paper `#F7F6F0` (Light) / Graphite `#101110` (Dark) — lets textile swatches and photography lead without competing noise.
   - **25% Ink & Structure:** Jet Black `#111111` (Light) / Off-White `#F5F5F0` (Dark) — ultra-crisp hierarchy and neo-brutalist framing.
   - **10% Primary Action:** Botanical `#1E7B59` (Light, 5.2:1 with `#FFFFFF`) / Mint Pulse `#34D399` (Dark, 10.6:1 with `#101110`).
   - **5% Highlight & Badges:** Acid Lime `#D9F27E` (Light) / Volt Highlight `#B8E635` (Dark) — always paired with `#111111` ink (≥ 14:1 contrast).
2. **Kinetic Motion Mechanics:**
   - **Scroll-Velocity Marquees (`KineticMarquee`):** Infinite horizontal tickers that accelerate and reverse smoothly based on scroll direction (`useScroll` + `useVelocity` + `useSpring`). Freeze cleanly under `prefers-reduced-motion`.
   - **3D Perspective Bento Flips (`BentoFlipCard`):** Parent container holds `perspective: 1100px`; inner card rotates along Y-axis with `transform-style: preserve-3d`; front and back faces enforce `backface-visibility: hidden` and crisp `cubic-bezier(0.22, 1, 0.36, 1)` timing. Accessible via hover, keyboard focus/Enter, and touch tap.
3. **Zero Payload Delay:** Financial figures (`LKR`), stock quantities, SKUs, and RFID EPC counts render instantly in `JetBrains Mono` with `tabular-nums`.
4. **True Dual-Theme Parity:** Every surface binds strictly to semantic CSS tokens (`--bg`, `--surface`, `--surface-muted`, `--border`, `--text-primary`, `--primary`, `--highlight`) — zero hardcoded light-only surfaces.
5. **No Emoji Icons:** All navigation, catalog placeholders, notifications, and KPI tiles use crisp Lucide SVG icons and real fabric color swatches.

---

## 2. Token Architecture & Sources of Truth

- **Figma W3C Variables:** [`archive/design-tokens-figma-export/figma-variables.json`](./archive/design-tokens-figma-export/figma-variables.json) (moved during repo cleanup; `textilestock/design-tokens/theme.json` below is the live source Tailwind/CSS actually build from)
- **Web Tokens & Tailwind:** [`textilestock/design-tokens/theme.json`](./textilestock/design-tokens/theme.json) + [`textilestock/tailwind.config.ts`](./textilestock/tailwind.config.ts)
- **Web CSS Variables:** [`textilestock/src/app/globals.css`](./textilestock/src/app/globals.css)

| Token | Light Mode (Raw Paper) | Dark Mode (Graphite) | Role |
|---|---|---|---|
| `--bg` | `#F7F6F0` | `#101110` | App canvas (60%) |
| `--surface` | `#FFFFFF` | `#181A18` | Primary cards, tables, sheets |
| `--surface-raised` | `#FFFFFF` | `#202320` | Modals, popovers, active tiles |
| `--surface-muted` | `#EFECE3` | `#222522` | Table headers, pills, muted panels |
| `--border` | `#DCD8CC` | `#2A2D2A` | Structural hairlines |
| `--border-ink` | `#111111` | `#3E423E` | Neo-brutalist architectural framing |
| `--text-primary` | `#111111` | `#F5F5F0` | Headings & primary copy (25%) |
| `--text-secondary` | `#4A4A46` | `#B8B8B0` | Secondary copy & labels |
| `--text-muted` | `#6E6E68` | `#85857E` | Captions, metadata |
| `--primary` | `#1E7B59` | `#34D399` | Primary CTAs, active states (10%) |
| `--primary-fg` | `#FFFFFF` | `#101110` | Foreground text on `--primary` |
| `--highlight` | `#D9F27E` | `#B8E635` | Acid Lime / Volt badges (5%) |
| `--highlight-fg` | `#111111` | `#111111` | Foreground ink on `--highlight` |
| `--positive` / `--negative` | `#1E7B59` / `#C8322B` | `#34D399` / `#F87171` | Stock healthy / Disputed or empty |

---

## 3. Typography System

- **Display / Headings (`--font-display`):** `Space Grotesk` (500, 600, 700), tight tracking (`-0.03em`)
- **UI / Body (`--font-sans`):** `Plus Jakarta Sans` (400, 500, 600, 700)
- **Data / SKUs / Currency (`--font-mono`):** `JetBrains Mono` (400, 500, 600) with `tabular-nums`
