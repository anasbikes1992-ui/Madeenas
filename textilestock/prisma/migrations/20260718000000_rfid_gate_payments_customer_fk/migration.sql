-- Customer <-> User FK: links a wholesale Customer record to its self-service
-- portal login (User with role CUSTOMER), replacing email-string matching at
-- query time. Nullable: most wholesale customers are staff-managed only.
ALTER TABLE "Customer" ADD COLUMN "userId" TEXT;
ALTER TABLE "Customer" ADD COLUMN "creditTermDays" INTEGER;
CREATE UNIQUE INDEX "Customer_userId_key" ON "Customer"("userId");
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: match existing CUSTOMER-role users to Customer rows by email,
-- the same matching logic the app used at query time until now.
UPDATE "Customer" c
SET "userId" = u.id
FROM "User" u
WHERE u.role = 'CUSTOMER'
  AND c."userId" IS NULL
  AND c.email IS NOT NULL
  AND lower(u.email) = lower(c.email);

-- Cheque owner type (own chequebook vs. a third-party cheque endorsed to us)
-- and split-payment support.
CREATE TYPE "ChequeOwnerType" AS ENUM ('OWN', 'THIRD_PARTY');

ALTER TABLE "Sale" ADD COLUMN "chequeOwnerType" "ChequeOwnerType";
ALTER TABLE "Sale" ADD COLUMN "chequeDrawerName" TEXT;

CREATE TABLE "SalePayment" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "paymentMode" "PaymentMode" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "chequeNo" TEXT,
    "chequeBank" TEXT,
    "chequeDate" TIMESTAMP(3),
    "chequeOwnerType" "ChequeOwnerType",
    "chequeDrawerName" TEXT,
    "reference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalePayment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SalePayment_saleId_idx" ON "SalePayment"("saleId");

ALTER TABLE "SalePayment" ADD CONSTRAINT "SalePayment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Container / packing-list intake reference on PurchaseOrder, so an RFID
-- main-bay-door intake scan can be matched to the right expected line items.
ALTER TABLE "PurchaseOrder" ADD COLUMN "containerRef" TEXT;
ALTER TABLE "PurchaseOrder" ADD COLUMN "packingListRef" TEXT;
CREATE INDEX "PurchaseOrder_containerRef_idx" ON "PurchaseOrder"("containerRef");

-- RFID gate (physical door) config.
CREATE TYPE "RfidGateDoorType" AS ENUM ('MAIN_BAY', 'SIDE', 'INTERNAL');

CREATE TABLE "RfidGate" (
    "id" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "doorType" "RfidGateDoorType" NOT NULL DEFAULT 'SIDE',
    "doorWidthM" DECIMAL(4,2),
    "readerDeviceId" TEXT,
    "antennaZoneMap" JSONB,
    "alarmEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RfidGate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RfidGate_locationId_idx" ON "RfidGate"("locationId");

ALTER TABLE "RfidGate" ADD CONSTRAINT "RfidGate_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Link an RFID scan session to the PurchaseOrder it's reconciling (inbound)
-- and/or the physical gate it was scanned through.
ALTER TABLE "RfidScanSession" ADD COLUMN "purchaseOrderId" TEXT;
ALTER TABLE "RfidScanSession" ADD COLUMN "gateId" TEXT;

CREATE INDEX "RfidScanSession_purchaseOrderId_idx" ON "RfidScanSession"("purchaseOrderId");
CREATE INDEX "RfidScanSession_gateId_idx" ON "RfidScanSession"("gateId");

ALTER TABLE "RfidScanSession" ADD CONSTRAINT "RfidScanSession_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RfidScanSession" ADD CONSTRAINT "RfidScanSession_gateId_fkey" FOREIGN KEY ("gateId") REFERENCES "RfidGate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Exception alerts: a gate scan that couldn't be reconciled automatically.
CREATE TYPE "RfidExceptionReason" AS ENUM ('NO_OPEN_ORDER', 'UNKNOWN_TAG', 'WRONG_LOCATION', 'QTY_MISMATCH');

CREATE TABLE "RfidExceptionAlert" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "epc" TEXT NOT NULL,
    "reason" "RfidExceptionReason" NOT NULL,
    "note" TEXT,
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RfidExceptionAlert_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RfidExceptionAlert_sessionId_idx" ON "RfidExceptionAlert"("sessionId");
CREATE INDEX "RfidExceptionAlert_resolvedById_idx" ON "RfidExceptionAlert"("resolvedById");

ALTER TABLE "RfidExceptionAlert" ADD CONSTRAINT "RfidExceptionAlert_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "RfidScanSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RfidExceptionAlert" ADD CONSTRAINT "RfidExceptionAlert_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
