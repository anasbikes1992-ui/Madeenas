# Madeena — Textile Inventory, POS & UHF RFID Smart Stock Movement

Unified monorepo for **Madeena Textiles** (Sri Lanka — LKR + 18% VAT), combining multi-location inventory, Point of Sale (POS), customer ordering, and **Bluetooth UHF RFID + Location QR smart stock movement**.

## Repository Structure

| Path | Description |
|---|---|
| [`textilestock/`](./textilestock) | **Next.js 16 + Prisma + PostgreSQL** web admin console, POS, customer storefront, and REST APIs (`/api/rfid/*`, `/api/transfers/*`, `/api/stock-audits/*`, `/api/mobile/*`, `/api/reports/tax`). |
| [`textilestock_mobile/`](./textilestock_mobile) | **Flutter + Android (Kotlin)** staff & customer mobile app with 4-tab RFID Operations Center (`Scan & Tag`, `Transfer`, `Audit`, `Settings`), Bluetooth UHF native channels, optical barcode/QR scanner, and offline sync queue. |
| [`Grabber_RFID_Smart_Stock_Movement_DIY_Blueprint.md`](./Grabber_RFID_Smart_Stock_Movement_DIY_Blueprint.md) | Hardware-agnostic UHF RFID pilot & warehouse-to-shop movement architecture blueprint. |
| [`TEXTILE-DOCS/`](./TEXTILE-DOCS) | Product taxonomy, multi-channel sales strategy, and operational documentation. |

---

## Core Architecture & Safety Invariants

1. **Evidence vs. Inventory Ledger:** Raw UHF RFID reads (`RfidRawRead` inside `RfidScanSession`) are stored strictly as **audit evidence** and never silently mutate `Stock`.
2. **Centralized `StockService` & Durable Idempotency:** All confirmed stock transfers (`IN_TRANSIT` → `RECEIVED` / `DISPUTED`), stock-ins, and manager-approved `StockAudit`s execute inside PostgreSQL transactions via `StockService` + `IdempotencyRecord` (`X-Idempotency-Key`) + mandatory `AuditLog`.
3. **Standalone PostgreSQL Ready:** Runs cleanly on standalone PostgreSQL 15+ (no mandatory Supabase dependency; product uploads persist locally or via base64 fallback).

---

## Quick Start

### 1. Backend & Web (`textilestock`)
```bash
cd textilestock
cp .env.example .env.local
npm install
npx prisma generate
npx prisma db push
npm run dev
```

### 2. Mobile App (`textilestock_mobile`)
```bash
cd textilestock_mobile
flutter pub get
flutter analyze
flutter run --dart-define=API_URL=http://10.0.2.2:3000/api
```
