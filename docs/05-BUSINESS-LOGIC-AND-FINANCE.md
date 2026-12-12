# 05 · Business Logic, Inventory & Finance Engine

Madeena Textiles enforces all financial, tax, and inventory invariants **server-side** inside atomic PostgreSQL transactions so neither web nor mobile clients can cause stock drift or pricing tampering.

---

## 1. Pricing & 18% VAT Engine (`src/lib/tax.ts`, `src/lib/pricing.ts`, `src/services/sales.service.ts`)

- **Server-Side Pricing Authority:** Client-supplied line totals are never trusted. `sales.service.ts` re-fetches every variant's authoritative price and cost from PostgreSQL and rejects stale client totals.
- **Cost & Real Margin Capture:** Every `SaleItem` snapshots its real `costPrice` at checkout so gross profit, net profit, and margin percentages on the Dashboard and Finance reports reflect true unit economics.
- **18% VAT Calculation:** `calculateMultipleItemsTax()` computes exact subtotal, 18% VAT amount, and grand total in `LKR` using integer-safe decimal rounding (`src/lib/money.ts`).

---

## 2. Atomic Stock Guards & Concurrency (`src/services/stock.service.ts`)

- **Zero Oversell Guarantee:** Stock deductions run inside `prisma.$transaction()` with conditional quantity checks (`quantity >= requested`). Under concurrent checkout load, conflicting requests fail safely instead of driving inventory negative.
- **Unique Receipt & Document Numbers (`src/lib/doc-number.ts`):** Receipt numbers and transfer IDs are allocated atomically to avoid collisions under concurrency.
- **Unit Conversion Matrix (`saleToStockFactor`):** Warehouses can stock fabrics in `bolts` or `rolls` while POS and customer checkout sell in `meters` or `yards`, converting quantities accurately during deduction and restocking.

---

## 3. 2-Phase Inter-Branch Transfers (`src/lib/stock-transfer-policy.ts`)

```mermaid
stateDiagram-v2
  [*] --> PENDING: Branch requests stock
  PENDING --> APPROVED: Manager approves
  PENDING --> REJECTED: Manager rejects
  APPROVED --> DISPATCHED: Godown dispatches (source deducted)
  DISPATCHED --> RECEIVED: Destination verifies & receives (target incremented)
  DISPATCHED --> DISPUTED: Variance detected (shortage/damage logged)
  DISPUTED --> RECEIVED: Variance resolved & reconciled
```

---

## 4. Customer Credit Ledger (`src/services/credit.service.ts`)

- **Credit Limit Enforcement:** Before completing a `CREDIT` mode sale, the service verifies `currentReceivable + saleTotal <= creditLimit` and rejects ineligible or over-limit customers.
- **Oldest-Entry-First Settlement:** Partial or full customer payments (`POST /api/credit/payments`) automatically settle open `CreditEntry` rows strictly oldest-first, split cleanly across multiple invoices, reject zero/negative/overpayment amounts, and prevent double-crediting under concurrent requests.

---

## 5. Returns & Notifications

- **Returns (`src/services/returns.service.ts`):** Supports customer-initiated and admin-managed returns with approval gates, conditional restocking back into branch inventory, and refund/credit reconciliation.
- **Multi-Channel Dispatcher (`src/services/notification-dispatcher.service.ts`):** Dispatches receipts, transfer alerts, and order status updates across Email (Resend), SMS (Twilio), WhatsApp (Twilio), and Mobile Push (Firebase Admin), degrading gracefully when optional provider credentials are unset.
