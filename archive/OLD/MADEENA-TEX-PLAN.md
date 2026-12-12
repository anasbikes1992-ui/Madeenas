# Madeena Tex — Full Codebase Audit & Roadmap
**Date:** May 2026  
**Status:** Fixes applied in this session. Roadmap below covers what remains.

---

## 1. What Exists Today

### Web App (`textilestock/`) — Next.js 16 + React 19 + Prisma + Supabase PostgreSQL
Deployed to Vercel as project **madeenas** → `https://madeenas.vercel.app`

| Area | Status |
|---|---|
| Auth (NextAuth v5, JWT sessions) | ✅ Working |
| Role system (SUPER_ADMIN / ADMIN / MANAGER / STORE_KEEPER / SHOP_STAFF / FINANCE / CUSTOMER) | ✅ Complete |
| Products + Categories + Suppliers | ✅ Working |
| Stock-In recording | ✅ Working |
| Stock-Out request/approval workflow (PENDING → APPROVED → DISPATCHED → ACKNOWLEDGED) | ✅ Working |
| POS / Sales (web) | ✅ Working |
| Finance dashboard + review workflow | ✅ Working |
| Customer Orders (web storefront) | ✅ Working |
| Gallery (public product listing) | ✅ Working |
| Reports + Audit logs | ✅ Working |
| Notifications | ✅ Working |
| KPI Dashboard | ✅ Scaffolded |
| PWA (offline shell, manifest) | ✅ Configured |
| Hourly backup via Vercel cron + Resend email | ✅ Configured (BACKUP_ENABLED=false by default) |
| WhatsApp notifications for customer orders | ✅ Configured (WHATSAPP_ENABLED=false by default) |
| Mobile login API (`/api/mobile/login`) | ✅ Working |
| Mobile session verify (`/api/mobile/me`) | ✅ Working |
| Mobile products API (`/api/mobile/products`) | ✅ **Created this session** |
| Mobile locations API (`/api/mobile/locations`) | ✅ **Created this session** |
| Mobile stock-out API (`/api/mobile/stock-out`) | ✅ **Created this session** |
| Mobile sales API (`/api/mobile/sales`) | ✅ **Created this session** |

### Mobile App (`textilestock_mobile/`) — Flutter 3.x + BLoC + Dio
Targets Android and iOS. API base URL: `https://madeenas.vercel.app/api`

| Feature | Status |
|---|---|
| Login screen (staff / customer toggle) | ✅ Working |
| Secure token storage (flutter_secure_storage) | ✅ Working |
| Session restore on app launch | ✅ Working |
| Staff home screen | ✅ Working |
| Inventory list | ✅ **Fixed this session** (was calling wrong endpoint) |
| Barcode scanner | ✅ Present |
| Stock-out form — fetch real locations | ✅ **Fixed this session** (was hardcoded) |
| Stock-out form — submit to API | ✅ **Fixed this session** (was a no-op) |
| POS product catalog | ✅ **Fixed this session** (was calling wrong endpoint) |
| POS checkout & sale submission | ✅ **Fixed this session** (was calling wrong endpoint) |
| Customer catalog (gallery) | ✅ Working (uses public `/api/gallery`) |
| Android app name + package ID | ✅ **Fixed this session** (`com.madeena.tex`) |
| iOS app display name | ✅ **Fixed this session** (`Madeena Tex`) |
| Camera permission (Android + iOS) | ✅ **Fixed this session** |
| Unused `get_it` dependency removed | ✅ **Fixed this session** |

---

## 2. Root Problem Fixed This Session

**The mobile app was calling `/api/products` and `/api/sales`** — routes that use NextAuth session cookies for auth. Mobile devices send a Bearer JWT token (issued by `/api/mobile/login`), not a session cookie, so every API call was returning **401 Unauthorized**. The app appeared to work visually but nothing loaded from the server.

**Fix:** Four new routes created under `/api/mobile/` that accept `Authorization: Bearer <token>`:
- `GET  /api/mobile/products` — product list with stock levels
- `GET  /api/mobile/locations` — active locations for dropdowns
- `POST /api/mobile/stock-out` — submit stock-out request (with stock validation)
- `GET  /api/mobile/stock-out` — list user's own requests
- `POST /api/mobile/sales` — POS checkout (stock deduction + customer record in one transaction)
- `GET  /api/mobile/sales` — sales history

All mobile repositories and screens updated to call `/mobile/*` endpoints.

---

## 3. Environment Variables — Required Values

### Web (Vercel dashboard → madeenas project → Environment Variables)
These MUST be set in Vercel for production. Currently `.env.local` has some placeholder/dev values.

```
# Already set correctly:
DATABASE_URL          postgresql://postgres.klklufcegyfgezvjmanr:...
DIRECT_URL            postgresql://postgres:...@db.klklufcegyfgezvjmanr...
AUTH_SECRET           (set a real 32+ char secret)
NEXTAUTH_SECRET       (same as AUTH_SECRET)
MOBILE_JWT_SECRET     (set a real 32+ char secret — different from AUTH_SECRET)

# Fix these — still placeholders:
AUTH_URL              https://madeenas.vercel.app    ← NOT "your-app.vercel.app"
NEXTAUTH_URL          https://madeenas.vercel.app
NEXT_PUBLIC_APP_URL   https://madeenas.vercel.app

# Supabase — get real keys from Supabase dashboard → Settings → API:
NEXT_PUBLIC_SUPABASE_URL          https://klklufcegyfgezvjmanr.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY     (real anon key — NOT the one with ".test" suffix in .env.local)
SUPABASE_SERVICE_ROLE_KEY         (real service role key — NOT "test-service-role-key")

# Optional — enable when ready:
BACKUP_ENABLED           true
BACKUP_CRON_SECRET       (24+ char random string)
BACKUP_ADMIN_EMAILS      your-email@domain.com
BACKUP_FROM_EMAIL        noreply@madeena.com
RESEND_API_KEY           re_xxxx (get from resend.com)

WHATSAPP_ENABLED         true   (when WhatsApp Business API is set up)
```

### Mobile (Flutter)
The API URL is compiled in via `String.fromEnvironment('API_URL')`. No env file needed for production — the default `https://madeenas.vercel.app/api` is correct. For dev/staging you can pass `--dart-define=API_URL=http://192.168.x.x:3000/api` when running.

---

## 4. What's Still Needed — Web

### 4a. High Priority

| Item | Notes |
|---|---|
| **Fix Supabase keys in Vercel** | `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` are test/placeholder values. Grab real values from Supabase dashboard → Settings → API. Without real keys, Supabase Storage (product images) fails. |
| **Set correct AUTH_URL / NEXTAUTH_URL in Vercel** | Still shows `your-app.vercel.app` as placeholder. Must be `https://madeenas.vercel.app`. This can cause NextAuth callback failures. |
| **KPI Dashboard data wiring** | The page is scaffolded but charts need real data queries connected. Wire up: total stock value, top-selling SKUs, low stock alerts, daily/weekly sales trend. |
| **Low stock notifications** | When stock falls below `product.lowStockAt`, a notification should be created. Currently no trigger exists — add to stock-out approval and sale creation logic. |
| **Image upload (Supabase Storage)** | The upload API route exists but Supabase Storage bucket needs to be created and `SUPABASE_SERVICE_ROLE_KEY` must be real. Bucket name: `product-images`, policy: public read. |

### 4b. Medium Priority

| Item | Notes |
|---|---|
| **Upstash Redis for rate limiting** | Currently falls back to in-memory (single-process) rate limiting. On Vercel (serverless), each request may hit a different process — in-memory limits don't persist. Sign up at upstash.com, create a Redis database, add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to Vercel. |
| **Hourly backup — enable in production** | Set `BACKUP_ENABLED=true`, configure Resend account, set `BACKUP_ADMIN_EMAILS`. The cron job is already in `vercel.json`. |
| **Bulk product import validation errors** | The `/api/admin/products/bulk-import` route needs better row-level error reporting (which row failed, why). |
| **Finance reconciliation — discrepancy alerts** | When a finance review is marked DISCREPANCY, no notification goes to admins. Add a notification creation step. |
| **Customer order → WhatsApp notification** | Infrastructure exists, just needs `WHATSAPP_ENABLED=true` and valid Meta API credentials. |
| **Audit log retention / pagination** | Audit logs have no cleanup policy. Add a scheduled cron to archive/delete logs older than 90 days. |

### 4c. Nice to Have

| Item | Notes |
|---|---|
| **Dashboard export — Excel** | Currently exports CSV. Add XLSX export using the existing `xlsx` library. |
| **Multi-location stock transfer** | Stock-out to another location (transfer) exists in the schema but the UI flow could be clearer — add a dedicated "Transfer Stock" button separate from "Dispatch". |
| **Supplier statement report** | List all stock-ins per supplier with total cost value — useful for reconciling with supplier invoices. |
| **PWA push notifications** | The PWA manifest is configured. Add a service worker push subscription so admins get browser notifications for new stock-out requests and low stock alerts. |

---

## 5. What's Still Needed — Mobile App

### 5a. High Priority (Build-blocking)

| Item | What to do |
|---|---|
| **App icon** | Add `flutter_launcher_icons: ^0.14.1` to dev_dependencies. Create `assets/icon/icon.png` (1024×1024 px with Madeena Tex logo). Run `dart run flutter_launcher_icons`. Without this the app shows the default Flutter icon. |
| **Splash screen** | Add `flutter_native_splash: ^2.4.1` to dev_dependencies. Configure background color `#0F172A` (navy, matching the app theme). Run `dart run flutter_native_splash:create`. |
| **Stock-out call site** | ✅ **Fixed this session** — `InventoryScreen` now has a "Request Stock Out" button on each product card that opens `StockOutForm` with `productId`, `productName`, `sku`, and `availableQty`. |
| **Token expiry handling** | ✅ **Fixed this session** — `ApiClient` now has an `onError` Dio interceptor that clears token/mode storage and dispatches `LogoutRequested` to `AuthBloc` on any 401 response. `main.dart` wired as a `StatefulWidget` to avoid circular dependency. |

### 5b. Medium Priority

| Screen / Feature | What to build |
|---|---|
| **Stock-In form (mobile)** | Staff need to record received goods from phone. Route: `POST /api/mobile/stock-in` (needs to be created on web). Form fields: product (search/scan), location, quantity, supplier (optional), batch number, cost price, note. |
| **My requests screen** | List of the user's own stock-out requests with status badges (PENDING / APPROVED / DISPATCHED). Call `GET /api/mobile/stock-out`. Simple list view, no actions needed. |
| **Dashboard summary (staff home)** | Replace the static "Inventory / POS" card grid with live summary: today's sales total, low stock count, pending requests count. One `GET /api/mobile/dashboard` call (needs to be created on web — aggregate query). |
| **Pull-to-refresh** | Add `RefreshIndicator` wrapper to `InventoryScreen`, `CustomerHomeScreen`, and `POSScreen`. The reload button in the AppBar exists but pull-to-refresh is the expected mobile gesture. |
| **Search on inventory screen** | The `InventoryRepository.fetchProducts()` now accepts a `search` param. Add a search TextField to `InventoryScreen` and pass it through. |
| **Sale receipt display** | After a successful POS checkout, show a receipt bottom sheet with: receipt number, items list, total, payment mode, timestamp. The `receiptNo` is now returned in the `/mobile/sales` response. |
| **Customer order placement (customer mode)** | `CustomerCatalogRepository.submitOrder()` already calls `/api/gallery` POST. Build the order form UI in `CustomerHomeScreen` — product tap → order form with name/email/phone/quantity/color preference. |
| **Notifications screen** | Call `GET /api/notifications`. Show a list of unread notifications with title, message, timestamp. Mark-as-read on tap. Add a bell icon badge to the staff home app bar. |

### 5c. Nice to Have

| Item | Notes |
|---|---|
| **Offline mode (inventory)** | Cache the last product list using `shared_preferences` (already in pubspec). Show stale data when offline with a banner. |
| **Barcode scan on POS** | The `ScannerScreen` exists for inventory. Add a scan button to the POS product search so staff can scan a barcode to find and add a product to cart. |
| **Dark mode** | The app uses `ColorScheme.fromSeed` with `Brightness.light`. Add a toggle and persist in `shared_preferences`. |
| **Android release signing** | `build.gradle.kts` still uses debug signing for release. Create a keystore, add signing config, and set up GitHub Actions to build and sign the APK. |
| **iOS Bundle ID in Xcode** | The bundle identifier in Xcode project still needs to be changed from the default to `com.madeena.tex`. Open `ios/Runner.xcodeproj` in Xcode → Runner target → Signing & Capabilities → Bundle Identifier. |

---

## 6. Immediate Next Steps (Ordered)

1. **Vercel env vars** — Go to Vercel dashboard → madeenas → Settings → Environment Variables and set:
   - `AUTH_URL` = `https://madeenas.vercel.app`
   - `NEXTAUTH_URL` = `https://madeenas.vercel.app`
   - `NEXT_PUBLIC_APP_URL` = `https://madeenas.vercel.app`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = real key from Supabase dashboard
   - `SUPABASE_SERVICE_ROLE_KEY` = real service role key

2. **Deploy the new web routes + UI fixes** — `git add -A && git commit -m "fix: customer routing, login/signup redirects, homepage session-aware" && git push`. Vercel auto-deploys on push.

3. **Test the full customer flow** — Open `https://madeenas.vercel.app`, click "Browse Gallery", add items to cart, submit an order. Then sign up as a new customer and verify you land on `/gallery` after signup. Sign out, sign back in as the customer, verify redirect goes to `/gallery`.

4. **Test mobile login → inventory** — Run the Flutter app. Login as a SHOP_STAFF user, go to Inventory, verify products load and "Request Stock Out" button appears and works.

5. **Add app icon** — Add `flutter_launcher_icons`, place the logo PNG, run the generator.

6. **Upstash Redis** — Create a free Redis DB at upstash.com, add the two env vars to Vercel.

---

## 7. Security Notes

- `cred.txt` in `D:\MADEENA\cred.txt` contains the plain-text database password. Delete this file once you've memorized/saved the credentials in a password manager. It is NOT tracked by git (it's outside the repo) but it is a plain text file on your machine.
- The `.env.local` in `textilestock/` is git-ignored (`.env*.local` rule). Do not rename it to `.env` — that would be committed.
- The `MOBILE_JWT_SECRET` should be different from `AUTH_SECRET`. Keep them separate — a compromised mobile token should not affect web sessions.
- Mobile JWTs expire in 12 hours. This is appropriate. Once the 401 interceptor is added, users will be re-prompted to login automatically.
- The `SEED_SECRET` route (`/api/seed`) is production-accessible. Consider removing or disabling it once the database is seeded.

---

## 8. Architecture Summary

```
┌─────────────────────────────────────────────────────────┐
│                   Vercel (madeenas)                     │
│  Next.js 16 · React 19 · Prisma 5 · NextAuth v5        │
│                                                         │
│  Web Users (Browser)          Mobile (Flutter)          │
│  ┌──────────────────┐         ┌─────────────────────┐  │
│  │ NextAuth session │         │ Bearer JWT (12h)     │  │
│  │ (cookie-based)   │         │ /api/mobile/*        │  │
│  └────────┬─────────┘         └──────────┬──────────┘  │
│           │                              │              │
│      /api/* routes                /api/mobile/* routes  │
│      (uses auth())               (uses verifyMobileToken)│
└──────────────────────────┬──────────────────────────────┘
                           │
              ┌────────────▼────────────┐
              │  Supabase PostgreSQL    │
              │  (Prisma ORM)           │
              └─────────────────────────┘

Flutter App (Android + iOS)
  BLoC state management
  Dio HTTP client (Bearer token interceptor)
  flutter_secure_storage (token persistence)
  mobile_scanner (barcode)
  Features: Auth · Inventory · POS · Customer Catalog
```
