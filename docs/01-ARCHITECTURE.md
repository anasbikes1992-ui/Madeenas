# 01 · System Architecture — Madeena Textiles

Madeena Textiles is a full-stack **textile commerce, multi-branch inventory, 18% VAT Point-of-Sale, finance/credit ledger, and UHF RFID stock control platform** engineered for wholesale and retail fabric operations.

---

## 1. High-Level Topology

```mermaid
flowchart TB
  subgraph Clients["Client Surfaces"]
    Web["Next.js 16 Web App\n(Landing · Storefront · Customer Portal · Admin/POS)"]
    Mobile["Flutter 3 Mobile App\n(Android / iOS · POS · Barcode · UHF RFID)"]
  end

  subgraph Core["Application & API Layer (Next.js 16 App Router)"]
    Proxy["src/proxy.ts\nAuth Guard · CSP · Role Redirects"]
    API["REST & Mobile APIs\n/api/* & /api/mobile/*"]
    Services["Domain Services\nsales · stock · credit · orders · rfid · returns · pricing"]
  end

  subgraph Data["Data & Integrations"]
    PG[("PostgreSQL / Supabase\nvia Prisma ORM")]
    Notify["Notifications\nResend Email · Twilio SMS/WhatsApp · Firebase Push"]
    Storage["Image & Backup Storage"]
  end

  Web --> Proxy --> API --> Services --> PG
  Mobile --> API
  Services --> Notify
  Services --> Storage
```

---

## 2. Repository Structure

| Path | Responsibility |
|---|---|
| `textilestock/` | Next.js 16 (React 19, TypeScript 5, Tailwind v4, Framer Motion, Prisma 5) web application & REST API backend |
| `textilestock_mobile/` | Flutter 3 (Dart 3, Material 3, `flutter_bloc`, `dio`, `google_fonts`) cross-platform mobile app |
| `design-tokens/` | W3C Design Tokens (`figma-variables.json`) shared across Figma, Web, and Mobile |
| `docs/` | Complete A–Z technical, design, business-logic, API, and operations documentation |
| `DESIGN.md` | Quick-reference **Kinetic Atelier v4.0** design system specification |

---

## 3. Security & Authentication Architecture

- **Web Sessions:** NextAuth v5 (`src/lib/auth.ts`, `src/lib/auth.config.ts`) using `bcryptjs` password verification, JWT session cookies, optional TOTP 2FA (`/api/auth/2fa/*`), and role-aware redirects (`getDashboardPath(role)`).
- **Mobile Auth:** Dedicated JWT endpoint (`/api/mobile/login`, `/api/mobile/me`) verified via `jose` (`src/lib/mobile-auth.ts`) and stored in `flutter_secure_storage`.
- **Edge/Request Guard (`src/proxy.ts`):** Enforces authentication on `/admin/*`, `/finance/*`, and `/sales`, applies role-based routing, and sets strict security headers including Content-Security-Policy (CSP).
- **Rate Limiting & Idempotency:** Upstash Redis rate limiter (`src/lib/rate-limit.ts`, with safe in-memory fallback) and idempotency key tracking (`src/lib/idempotency.ts`) prevent duplicate checkouts or transfer replays.
- **Audit Logging:** Every mutating inventory, financial, user, or transfer action records an immutable row in `AuditLog` (`src/lib/audit.ts`).
