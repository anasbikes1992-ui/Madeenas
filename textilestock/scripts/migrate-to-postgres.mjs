/**
 * Full Supabase -> Standalone PostgreSQL data & sequence migration utility.
 *
 * Usage:
 *   1) Export from live Supabase to ../backups/supabase-live-export:
 *        node scripts/migrate-to-postgres.mjs export
 *   2) Import into target PostgreSQL (reads TARGET_DATABASE_URL or DATABASE_URL):
 *        node scripts/migrate-to-postgres.mjs import
 */
import fs from 'fs'
import path from 'path'
import { execSync } from 'child_process'
import dotenv from 'dotenv'
import { PrismaClient } from '@prisma/client'

dotenv.config({ path: '.env.local' })
dotenv.config()

const EXPORT_DIR = path.resolve(process.cwd(), '..', 'backups', 'supabase-live-export')

// Ordered strictly by foreign-key dependency graph
const MODELS_IN_FK_ORDER = [
  { name: 'AppSetting', prop: 'appSetting' },
  { name: 'Location', prop: 'location' },
  { name: 'User', prop: 'user' },
  { name: 'Unit', prop: 'unit' },
  { name: 'UnitConversion', prop: 'unitConversion' },
  { name: 'Category', prop: 'category' },
  { name: 'Product', prop: 'product' },
  { name: 'ProductVariant', prop: 'productVariant' },
  { name: 'Stock', prop: 'stock' },
  { name: 'Supplier', prop: 'supplier' },
  { name: 'PurchaseOrder', prop: 'purchaseOrder' },
  { name: 'PurchaseOrderItem', prop: 'purchaseOrderItem' },
  { name: 'StockIn', prop: 'stockIn' },
  { name: 'StockAdjustment', prop: 'stockAdjustment' },
  { name: 'StockTransfer', prop: 'stockTransfer' },
  { name: 'StockTransferItem', prop: 'stockTransferItem' },
  { name: 'Customer', prop: 'customer' },
  { name: 'Shift', prop: 'shift' },
  { name: 'Sale', prop: 'sale' },
  { name: 'SaleItem', prop: 'saleItem' },
  { name: 'CreditLedger', prop: 'creditLedger' },
  { name: 'CreditEntry', prop: 'creditEntry' },
  { name: 'CreditPayment', prop: 'creditPayment' },
  { name: 'CustomerOrder', prop: 'customerOrder' },
  { name: 'OrderItem', prop: 'orderItem' },
  { name: 'Cart', prop: 'cart' },
  { name: 'CartItem', prop: 'cartItem' },
  { name: 'Return', prop: 'return' },
  { name: 'ReturnItem', prop: 'returnItem' },
  { name: 'AuditLog', prop: 'auditLog' },
  { name: 'Notification', prop: 'notification' },
  { name: 'WACatalogueSyncLog', prop: 'wACatalogueSyncLog' },
  { name: 'BackupLog', prop: 'backupLog' },
  { name: 'IdempotencyRecord', prop: 'idempotencyRecord' },
  { name: 'RfidTag', prop: 'rfidTag' },
  { name: 'RfidScanSession', prop: 'rfidScanSession' },
  { name: 'RfidRawRead', prop: 'rfidRawRead' },
  { name: 'StockAudit', prop: 'stockAudit' },
  { name: 'StockAuditItem', prop: 'stockAuditItem' },
]

async function runExport() {
  const sourceUrl = process.env.SOURCE_DATABASE_URL || process.env.DATABASE_URL
  if (!sourceUrl) throw new Error('SOURCE_DATABASE_URL or DATABASE_URL required')

  fs.mkdirSync(EXPORT_DIR, { recursive: true })
  const prisma = new PrismaClient({ datasources: { db: { url: sourceUrl } } })

  let totalRows = 0
  for (const m of MODELS_IN_FK_ORDER) {
    try {
      const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "${m.name}"`)
      fs.writeFileSync(
        path.join(EXPORT_DIR, `${m.name}.json`),
        JSON.stringify(rows, (_, v) => (typeof v === 'bigint' ? Number(v) : v), 2)
      )
      totalRows += rows.length
      console.log(`Exported ${m.name}: ${rows.length} rows`)
    } catch {
      // New tables (e.g. RfidTag) may not exist on legacy Supabase schema yet
      fs.writeFileSync(path.join(EXPORT_DIR, `${m.name}.json`), '[]')
      console.log(`Skipped ${m.name} (not yet on source DB): 0 rows`)
    }
  }

  await prisma.$disconnect()
  console.log(`Export complete -> ${EXPORT_DIR} (${totalRows} total rows)`)
}

async function runImport() {
  const targetUrl = process.env.TARGET_DATABASE_URL || process.env.DATABASE_URL
  if (!targetUrl) throw new Error('TARGET_DATABASE_URL or DATABASE_URL required')

  console.log('1/3 Pushing Prisma schema to target PostgreSQL...')
  execSync('npx prisma db push --skip-generate', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: targetUrl, DIRECT_URL: targetUrl },
  })

  const prisma = new PrismaClient({ datasources: { db: { url: targetUrl } } })

  console.log('2/3 Creating document-number sequences...')
  const sequences = [
    'receipt_number_seq',
    'order_number_seq',
    'return_number_seq',
    'transfer_number_seq',
    'po_number_seq',
  ]
  for (const seq of sequences) {
    await prisma.$executeRawUnsafe(`CREATE SEQUENCE IF NOT EXISTS "${seq}" START 1000;`)
  }

  console.log(`3/3 Importing data from ${EXPORT_DIR}...`)
  let importedTotal = 0
  for (const m of MODELS_IN_FK_ORDER) {
    const file = path.join(EXPORT_DIR, `${m.name}.json`)
    if (!fs.existsSync(file)) continue
    const rows = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!Array.isArray(rows) || rows.length === 0) continue

    const res = await prisma[m.prop].createMany({
      data: rows,
      skipDuplicates: true,
    })
    importedTotal += res.count
    console.log(`Imported ${m.name}: ${res.count}/${rows.length} rows`)
  }

  await prisma.$disconnect()
  console.log(`Migration complete (${importedTotal} rows inserted).`)
}

const mode = process.argv[2] || 'export'
if (mode === 'export') {
  runExport().catch((e) => {
    console.error(e)
    process.exit(1)
  })
} else if (mode === 'import') {
  runImport().catch((e) => {
    console.error(e)
    process.exit(1)
  })
} else {
  console.error('Usage: node scripts/migrate-to-postgres.mjs [export|import]')
  process.exit(1)
}
