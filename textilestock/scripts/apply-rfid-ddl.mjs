/**
 * Idempotent additive DDL applier over pooled DATABASE_URL (port 6543)
 * when direct port 5432 is blocked by VPN/ISP. Ensures all RFID, Audit,
 * Idempotency, and enum/column extensions exist without dropping any data.
 */
import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'

dotenv.config({ path: '.env.local' })
dotenv.config()

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
})

const STATEMENTS = [
  // 1. Enum values on existing Postgres enums
  `ALTER TYPE "LocationType" ADD VALUE IF NOT EXISTS 'BIN'`,
  `ALTER TYPE "LocationType" ADD VALUE IF NOT EXISTS 'RETURNS'`,
  `ALTER TYPE "LocationType" ADD VALUE IF NOT EXISTS 'DAMAGED'`,
  `ALTER TYPE "LocationType" ADD VALUE IF NOT EXISTS 'IN_TRANSIT'`,
  `ALTER TYPE "LocationType" ADD VALUE IF NOT EXISTS 'QUARANTINE'`,
  `ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'IN_TRANSIT'`,
  `ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'PARTIAL_RECEIVED'`,
  `ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'DISPUTED'`,

  // 2. New enums
  `DO $$ BEGIN CREATE TYPE "RfidTagStatus" AS ENUM ('ACTIVE', 'LOST', 'RETIRED', 'DAMAGED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN CREATE TYPE "RfidSessionPurpose" AS ENUM ('TAGGING', 'DISPATCH', 'RECEIVE', 'AUDIT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN CREATE TYPE "RfidSessionStatus" AS ENUM ('OPEN', 'CLOSED', 'COMMITTED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN CREATE TYPE "StockAuditStatus" AS ENUM ('IN_PROGRESS', 'PENDING_APPROVAL', 'POSTED', 'CANCELLED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$`,

  // 3. Additive columns on Location & ProductVariant
  `ALTER TABLE "Location" ADD COLUMN IF NOT EXISTS "parentLocationId" TEXT`,
  `DO $$ BEGIN ALTER TABLE "Location" ADD CONSTRAINT "Location_parentLocationId_fkey" FOREIGN KEY ("parentLocationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `CREATE INDEX IF NOT EXISTS "Location_parentLocationId_idx" ON "Location"("parentLocationId")`,

  `ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "barcode" TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "ProductVariant_barcode_key" ON "ProductVariant"("barcode")`,

  // 4. New tables
  `CREATE TABLE IF NOT EXISTS "IdempotencyRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_FLIGHT',
    "responseJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "IdempotencyRecord_scope_key_key" ON "IdempotencyRecord"("scope", "key")`,
  `CREATE INDEX IF NOT EXISTS "IdempotencyRecord_actorId_idx" ON "IdempotencyRecord"("actorId")`,

  `CREATE TABLE IF NOT EXISTS "RfidTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "epc" TEXT NOT NULL,
    "variantId" TEXT NOT NULL REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "status" "RfidTagStatus" NOT NULL DEFAULT 'ACTIVE',
    "assignedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retiredAt" TIMESTAMP(3),
    "retireReason" TEXT,
    "replacedByTagId" TEXT,
    "note" TEXT
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "RfidTag_epc_key" ON "RfidTag"("epc")`,
  `CREATE INDEX IF NOT EXISTS "RfidTag_variantId_status_idx" ON "RfidTag"("variantId", "status")`,
  `CREATE INDEX IF NOT EXISTS "RfidTag_epc_idx" ON "RfidTag"("epc")`,

  `CREATE TABLE IF NOT EXISTS "RfidScanSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "purpose" "RfidSessionPurpose" NOT NULL,
    "locationId" TEXT NOT NULL REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "transferId" TEXT REFERENCES "StockTransfer"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "readerDeviceId" TEXT,
    "startedById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "status" "RfidSessionStatus" NOT NULL DEFAULT 'OPEN',
    "note" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3)
  )`,
  `CREATE INDEX IF NOT EXISTS "RfidScanSession_locationId_status_idx" ON "RfidScanSession"("locationId", "status")`,
  `CREATE INDEX IF NOT EXISTS "RfidScanSession_transferId_idx" ON "RfidScanSession"("transferId")`,
  `CREATE INDEX IF NOT EXISTS "RfidScanSession_startedById_idx" ON "RfidScanSession"("startedById")`,

  `CREATE TABLE IF NOT EXISTS "RfidRawRead" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL REFERENCES "RfidScanSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "epc" TEXT NOT NULL,
    "rssi" INTEGER,
    "antenna" INTEGER,
    "readCount" INTEGER NOT NULL DEFAULT 1,
    "locationId" TEXT REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "RfidRawRead_sessionId_epc_key" ON "RfidRawRead"("sessionId", "epc")`,
  `CREATE INDEX IF NOT EXISTS "RfidRawRead_epc_idx" ON "RfidRawRead"("epc")`,
  `CREATE INDEX IF NOT EXISTS "RfidRawRead_sessionId_idx" ON "RfidRawRead"("sessionId")`,

  `CREATE TABLE IF NOT EXISTS "StockAudit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "auditNo" TEXT NOT NULL,
    "locationId" TEXT NOT NULL REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "sessionId" TEXT REFERENCES "RfidScanSession"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "status" "StockAuditStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "note" TEXT,
    "createdById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "approvedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "StockAudit_auditNo_key" ON "StockAudit"("auditNo")`,
  `CREATE INDEX IF NOT EXISTS "StockAudit_locationId_status_idx" ON "StockAudit"("locationId", "status")`,
  `CREATE INDEX IF NOT EXISTS "StockAudit_createdById_idx" ON "StockAudit"("createdById")`,

  `CREATE TABLE IF NOT EXISTS "StockAuditItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "auditId" TEXT NOT NULL REFERENCES "StockAudit"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "variantId" TEXT NOT NULL REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "expectedQty" DECIMAL(12,3) NOT NULL,
    "detectedQty" DECIMAL(12,3) NOT NULL,
    "varianceQty" DECIMAL(12,3) NOT NULL,
    "missingEpcs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "unexpectedEpcs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "StockAuditItem_auditId_variantId_key" ON "StockAuditItem"("auditId", "variantId")`,
  `CREATE INDEX IF NOT EXISTS "StockAuditItem_auditId_idx" ON "StockAuditItem"("auditId")`,
  `CREATE INDEX IF NOT EXISTS "StockAuditItem_variantId_idx" ON "StockAuditItem"("variantId")`,

  // 5. Document sequences
  `CREATE SEQUENCE IF NOT EXISTS "receipt_number_seq" START 1`,
  `CREATE SEQUENCE IF NOT EXISTS "order_number_seq" START 1`,
  `CREATE SEQUENCE IF NOT EXISTS "return_number_seq" START 1`,
  `CREATE SEQUENCE IF NOT EXISTS "transfer_number_seq" START 1`,
  `CREATE SEQUENCE IF NOT EXISTS "po_number_seq" START 1`,
]

async function main() {
  for (let i = 0; i < STATEMENTS.length; i++) {
    await prisma.$executeRawUnsafe(STATEMENTS[i])
  }
  console.log(`Applied ${STATEMENTS.length} additive DDL statements successfully.`)
  await prisma.$disconnect()
}

main().catch((err) => {
  console.error('DDL apply failed:', err)
  process.exit(1)
})
