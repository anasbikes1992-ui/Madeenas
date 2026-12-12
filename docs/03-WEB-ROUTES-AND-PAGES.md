# 03 · Web Routes, Pages & RBAC Matrix

Complete A–Z map of every Next.js App Router page in `textilestock/src/app/`.

---

## 1. Public & Storefront Routes

| Route | Component / Purpose | Auth |
|---|---|---|
| `/` | `HomeLandingPage` — Neo-Brutalist Atelier landing page, 3D Bento showcase, Kinetic Marquee, FAQ + JSON-LD SEO (auto-redirects authenticated users to their role dashboard) | Public |
| `/gallery` | `EnhancedGallery` — Live fabric catalog with EN/SI/TA language switcher, 3D swatch flip cards, saved swatches, and direct quote/inquiry submission | Public |
| `/login` | Unified dual-pane sign-in (routes users automatically by role) | Public |
| `/signup` | Customer self-registration with auto sign-in | Public |
| `/api-docs` | Interactive OpenAPI / Swagger documentation powered by `/openapi.json` | Public |

---

## 2. Customer Portal Routes (`/customer/*`)

| Route | Purpose |
|---|---|
| `/customer/login` & `/customer/signup` | Customer-dedicated auth screens |
| `/customer/products` | Authenticated fabric catalog with live stock badges and add-to-cart modal |
| `/customer/cart` | Shopping cart with quantity controls and server-side validation |
| `/customer/checkout` | Checkout flow with live 18% VAT breakdown |
| `/customer/orders` & `/customer/orders/[id]` | Customer order list and fulfillment lifecycle timeline |
| `/customer/returns` & `/customer/returns/new` | Return history and new return request submission |
| `/customer/dashboard` | Customer account summary |

---

## 3. Admin, Operations & Finance Routes

| Route | Purpose | Allowed Roles |
|---|---|---|
| `/admin/dashboard` | Executive KPI Bento dashboard, 14-day revenue trend, low-stock alerts, recent sales | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `STORE_KEEPER`, `SHOP_STAFF` |
| `/admin/products`, `/new`, `/[id]`, `/[id]/edit` | Product & color-variant CRUD, bulk import/export, barcode generation | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `STORE_KEEPER` |
| `/admin/inventory` | Cross-location stock matrix, CSV export/import | `SUPER_ADMIN`, `ADMIN`, `MANAGER` |
| `/admin/stock-in` | Receive supplier bolts/rolls into warehouse stock | `SUPER_ADMIN`, `ADMIN`, `MANAGER` |
| `/admin/stock-adjustments` | Controlled stock write-offs, damages, and corrections | `SUPER_ADMIN`, `ADMIN`, `MANAGER` |
| `/admin/stock-journal` | Immutable ledger of every stock movement | All staff roles + `FINANCE` |
| `/admin/rfid` | UHF RFID EPC & Web NFC (`NDEFReader`) tag management, location QR PDF printing, & live audit session console | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `STORE_KEEPER`, `SHOP_STAFF` |
| `/admin/transfers`, `/new`, `/[id]` | 2-phase inter-branch transfers (request → approve → dispatch → receive/reconcile) | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `STORE_KEEPER`, `SHOP_STAFF` |
| `/admin/pos` | Counter Point-of-Sale with 18% VAT, multi-unit conversion, credit/cash/card/cheque, PDF & WhatsApp receipts | `SUPER_ADMIN`, `ADMIN`, `SHOP_STAFF` |
| `/admin/sales` & `/sales` | Sales receipt history, invoice reprinting, and sales hub | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `FINANCE`, `SHOP_STAFF` |
| `/admin/pricing` | Tiered wholesale/retail pricing rules engine | `SUPER_ADMIN`, `ADMIN`, `MANAGER` |
| `/admin/customer-orders` | Online customer inquiry & order fulfillment queue | `SUPER_ADMIN`, `ADMIN`, `MANAGER` |
| `/admin/returns` | Return approval, restocking, and refund reconciliation | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `FINANCE` |
| `/admin/finance/dashboard` & `/finance/dashboard` | P&L overview, cashflow, VAT collected, and receivables | `SUPER_ADMIN`, `ADMIN`, `FINANCE` |
| `/admin/finance/credit` | Customer credit ledgers, limits, and oldest-first settlements | `SUPER_ADMIN`, `ADMIN`, `FINANCE`, `MANAGER` |
| `/admin/analytics` | Deep revenue, margin, dead-stock, and customer retention charts | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `FINANCE` |
| `/admin/reports`, `/tax`, `/audit-logs` | Financial exports, 18% VAT tax reports, and security audit logs | `SUPER_ADMIN`, `ADMIN`, `MANAGER`, `FINANCE` (`audit-logs`: Admin+) |
| `/admin/settings/*` | `users`, `locations`, `categories`, `units`, `suppliers`, `backup` | `SUPER_ADMIN`, `ADMIN` (`units`: `SUPER_ADMIN`; `suppliers`: Manager+) |
| `/admin/notifications` & `/admin/history` | Live alerts & full system history | All staff (`history`: `SUPER_ADMIN`) |

---

## 4. Consolidated Legacy Redirects

To preserve bookmarks without maintaining duplicate code, the following legacy URLs automatically server-redirect (`307`):
- `/admin/kpi-dashboard` → `/admin/dashboard`
- `/admin/my-requests` & `/admin/stock-out` → `/admin/transfers`
- `/admin/new-request` & `/admin/send-stock` → `/admin/transfers/new`
