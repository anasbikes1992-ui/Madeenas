# 06 · Database & API Reference

---

## 1. Core Database Entities (`textilestock/prisma/schema.prisma`)

| Domain | Core Models |
|---|---|
| **Identity & Access** | `User`, `Location`, `AuditLog`, `Notification` |
| **Catalog & Units** | `Category`, `Product`, `ProductVariant`, `Unit`, `UnitConversion`, `PricingRule`, `Supplier` |
| **Inventory & RFID** | `Stock`, `StockMovement`, `StockAdjustment`, `StockTransfer`, `StockTransferItem`, `RfidTag`, `StockAudit`, `StockAuditRead` |
| **Commerce & POS** | `Cart`, `CartItem`, `CustomerOrder`, `CustomerOrderItem`, `Sale`, `SaleItem`, `ReturnRequest` |
| **Finance & Credit** | `CreditLedger`, `CreditEntry`, `CreditPayment`, `ChequePayment` |
| **Operations** | `BackupLog`, `IdempotencyKey` |

---

## 2. Web & Shared REST APIs (`/api/*`)

Interactive OpenAPI 3 specification is served live at `/openapi.json` and rendered at `/api-docs`.

| Domain | Endpoints |
|---|---|
| **Health & Bootstrap** | `GET /api/health`, `GET /api/bootstrap` |
| **Authentication** | `/api/auth/[...nextauth]`, `POST /api/signup`, `POST /api/auth/2fa/setup`, `POST /api/auth/2fa/verify` |
| **Catalog & Gallery** | `GET /api/gallery`, `GET/POST /api/products`, `GET/PUT/DELETE /api/products/[id]`, `/api/products/search`, `/api/products/import`, `/api/products/export`, `/api/categories` |
| **Inventory & Stock** | `GET /api/inventory`, `/api/inventory/import`, `/api/inventory/export`, `POST /api/stock-in`, `GET/POST /api/stock-adjustments`, `GET /api/stock-journal` |
| **Transfers** | `GET/POST /api/transfers`, `GET/PATCH /api/transfers/[id]`, `/api/stock-out`, `/api/stock-send`, `/api/stock-send-v2` |
| **RFID & Audits** | `GET/POST /api/rfid/tags`, `DELETE /api/rfid/tags/[id]`, `GET/POST /api/rfid/sessions`, `POST /api/rfid/sessions/[id]/reads`, `/api/stock-audits` |
| **POS, Cart & Orders** | `GET/POST /api/sales`, `GET/POST /api/cart`, `PATCH/DELETE /api/cart/items/[id]`, `POST /api/cart/validate`, `POST /api/checkout`, `GET/POST /api/customer-orders`, `POST /api/customer-orders/[id]/fulfill`, `/api/orders/*`, `/api/returns` |
| **Pricing & Finance** | `GET/POST /api/pricing/rules`, `POST /api/pricing/calculate`, `GET /api/credit`, `POST /api/credit/payments`, `GET /api/customers/[id]/credit`, `GET /api/dashboard`, `GET /api/analytics`, `GET /api/reports`, `GET /api/reports/tax`, `GET /api/audit-logs` |
| **Settings & Backup** | `/api/users`, `/api/locations`, `/api/suppliers`, `/api/settings/units`, `/api/settings/conversions`, `POST /api/admin/backup`, `POST /api/internal/backup/hourly` |

---

## 3. Mobile-Dedicated JWT Endpoints (`/api/mobile/*`)

All mobile endpoints accept `Authorization: Bearer <jwt>` issued by `POST /api/mobile/login`:
- `POST /api/mobile/login` · `GET /api/mobile/me` · `GET /api/mobile/config`
- `GET /api/mobile/dashboard` · `GET /api/mobile/finance` · `GET /api/mobile/reports` · `GET /api/mobile/notifications`
- `GET /api/mobile/categories` · `GET/POST /api/mobile/products` · `GET /api/mobile/products/variants` · `GET /api/mobile/locations` · `GET /api/mobile/suppliers`
- `POST /api/mobile/stock-in` · `GET/POST /api/mobile/stock-out` · `PATCH /api/mobile/stock-out/[id]` · `POST /api/mobile/stock-send` · `PATCH /api/mobile/stock-send/[id]`
- `GET/POST /api/mobile/sales` · `GET/POST /api/mobile/customer-orders`
