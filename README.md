# Madeena Textiles — Kinetic Atelier Commerce, Inventory & RFID OS

Full-stack wholesale & retail textile platform unifying a multi-language fabric storefront, multi-branch warehouse inventory, 2-phase stock transfers, touch-first 18% VAT Point-of-Sale, customer credit ledgers, and UHF RFID stock audits across **Next.js 16** and **Flutter 3**.

---

## Quick Start

### 1. Web Application (`textilestock/`)
```bash
cd textilestock
npm install
npx prisma generate
npm run dev
```

### 2. Mobile Application (`textilestock_mobile/`)
```bash
cd textilestock_mobile
flutter pub get
flutter run
```

---

## A–Z Documentation Index

| # | Guide | Topics Covered |
|---|---|---|
| **01** | [Architecture](docs/01-ARCHITECTURE.md) | Full-stack topology, monorepo layout, NextAuth + Mobile JWT security, CSP, rate limiting, audit logs |
| **02** | [Design System (Kinetic Atelier v4.0)](docs/02-DESIGN-SYSTEM.md) | Raw Paper / Graphite / Botanical / Acid Lime palette, Space Grotesk + Plus Jakarta Sans + JetBrains Mono, `KineticMarquee`, `BentoFlipCard`, Figma & Flutter tokens |
| **03** | [Web Routes, Pages & RBAC](docs/03-WEB-ROUTES-AND-PAGES.md) | Complete A–Z route directory (Public, Customer, Admin, Finance, legacy redirects) and 7-role RBAC matrix |
| **04** | [Flutter Mobile App Guide](docs/04-MOBILE-APP-GUIDE.md) | BLoC auth, `AdminShell`, Touch POS, Barcode/QR scanner, 4-tab UHF RFID Hub with offline sync queue, APK builds |
| **05** | [Business Logic & Finance Engine](docs/05-BUSINESS-LOGIC-AND-FINANCE.md) | Atomic stock guards, 2-phase transfers, unit conversions, 18% VAT engine, oldest-first credit ledger, returns |
| **06** | [Database & API Reference](docs/06-DATABASE-AND-API-REFERENCE.md) | Prisma models, `/api/*` REST reference, `/api/mobile/*` JWT endpoints, OpenAPI docs |
| **07** | [Operations, Deployment & Testing](docs/07-OPERATIONS-DEPLOYMENT-AND-TESTING.md) | Environment variables, Vitest unit & integration suites, Flutter checks, backup/restore CLI, deployment checklist |

Quick design token spec: [DESIGN.md](DESIGN.md) · Figma variables: [design-tokens/figma-variables.json](design-tokens/figma-variables.json)
