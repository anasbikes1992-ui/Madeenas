import { z } from 'zod'

const optionalTrimmedString = z
  .string()
  .trim()
  .max(255)
  .optional()
  .transform((value) => value || null)

const optionalEmail = z
  .union([z.string().trim().email('Invalid email address'), z.literal('')])
  .optional()
  .transform((value) => value || null)

const phoneNumberOrEmpty = z
  .union([
    z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{6,14}$/, 'Phone number must be in international format'),
    z.literal(''),
  ])
  .optional()
  .transform((value) => value || null)

export const variantSchema = z.object({
  id: z.string().optional(),
  colorName: z.string().min(1, 'Color name is required'),
  colorHex: z.string().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color'),
  sku: z.string().min(3, 'SKU is required'),
  stockUnit: z.string().min(1, 'Stock unit is required'),
  stockUnitLabel: z.string().min(1, 'Stock unit label is required'),
  altUnit: z.string().optional().nullable(),
  altUnitLabel: z.string().optional().nullable(),
  saleUnit: z.string().min(1, 'Sale unit is required'),
  saleUnitLabel: z.string().min(1, 'Sale unit label is required'),
  saleToStockFactor: z.coerce.number().positive('Must be greater than 0'),
  lowStockAt: z.coerce.number().min(0, 'Threshold cannot be negative').default(10),
  costPrice: z.coerce.number().optional().nullable(),
  salePrice: z.coerce.number().optional().nullable(),
})

export type VariantFormData = z.infer<typeof variantSchema>

export const productSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  categoryId: z.string().min(1, 'Category is required'),
  description: z.string().optional().nullable(),
  variants: z.array(variantSchema).min(1, 'At least one variant is required')
})

export type ProductFormData = z.infer<typeof productSchema>

export const productCreateSchema = productSchema.extend({
  images: z.array(z.string()).optional(),
  barcodeType: z.string().trim().max(32).optional(),
})

export const productUpdateSchema = productCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
})

export const customerOrderStatusSchema = z.enum([
  'PENDING',
  'APPROVED',
  'PROCESSING',
  'READY',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
])

export const customerOrderAdminUpdateSchema = z
  .object({
    status: customerOrderStatusSchema.optional(),
  })
  .refine((d) => d.status !== undefined, {
    message: 'Provide status',
    path: ['status'],
  })

/**
 * Sale line item. Prices and totals are ALWAYS computed server-side from the
 * variant's salePrice; `unitPrice` is accepted only as an explicit, audited
 * cashier override (web POS price editing). Legacy fields (`subTotal`,
 * `saleToStockFactor`) are accepted from older clients but ignored — the
 * unit conversion factor is resolved from the variant.
 */
const saleLineItemSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  saleQty: z.coerce.number().positive('Quantity must be positive'),
  saleUnit: z.string().min(1).optional(),
  unitPrice: z.coerce.number().nonnegative().optional(),
  // Legacy client fields — ignored by the server.
  saleToStockFactor: z.coerce.number().optional(),
  subTotal: z.coerce.number().optional(),
})

export const saleCheckoutSchema = z.object({
  locationId: z.string().optional().nullable(),
  items: z.array(saleLineItemSchema).min(1, 'At least one item is required'),
  discountAmount: z.coerce.number().nonnegative().optional().default(0),
  /** Client's displayed total; when present the server rejects on mismatch (409). */
  expectedGrandTotal: z.coerce.number().nonnegative().optional(),
  // Legacy client field — ignored by the server (totals are recomputed).
  grandTotal: z.coerce.number().optional(),
  paymentMode: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'CHEQUE', 'CREDIT']).optional().default('CASH'),
  customerName: z.string().max(200).optional().nullable(),
  customerPhone: z.string().max(32).optional().nullable(),
  isCreditEligible: z.boolean().optional(),
  note: z.string().max(2000).optional().nullable(),
  chequeNo: z.string().max(64).optional().nullable(),
  chequeBank: z.string().max(128).optional().nullable(),
  chequeDate: z.coerce.date().optional().nullable(),
  chequeOwnerType: z.enum(['OWN', 'THIRD_PARTY']).optional().nullable(),
  chequeDrawerName: z.string().max(200).optional().nullable(),
  /** Split-tender breakdown; omit for an ordinary single-tender sale. */
  payments: z
    .array(
      z.object({
        paymentMode: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'CHEQUE', 'CREDIT']),
        amount: z.coerce.number().positive(),
        chequeNo: z.string().max(64).optional().nullable(),
        chequeBank: z.string().max(128).optional().nullable(),
        chequeDate: z.coerce.date().optional().nullable(),
        chequeOwnerType: z.enum(['OWN', 'THIRD_PARTY']).optional().nullable(),
        chequeDrawerName: z.string().max(200).optional().nullable(),
        reference: z.string().max(200).optional().nullable(),
      })
    )
    .optional(),
})

const stockInSingleSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  locationId: z.string().min(1, 'Location is required'),
  receivedQty: z.coerce.number().positive('Quantity must be greater than 0'),
  receivedUnit: z.string().min(1, 'Received unit is required'),
  conversionFactor: z.coerce.number().positive('Factor must be greater than 0').default(1),
  quantityAddedToStock: z.coerce.number().positive('Quantity added to stock must be positive'),
  batchNumber: z.string().optional(),
  supplierId: z.string().optional().nullable(),
  costPrice: z.coerce.number().optional().nullable(),
  note: z.string().optional(),
})

const stockInItemSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  receivedQty: z.coerce.number().positive('Quantity must be greater than 0'),
  receivedUnit: z.string().min(1, 'Received unit is required'),
  conversionFactor: z.coerce.number().positive('Factor must be greater than 0').default(1),
  quantityAddedToStock: z.coerce.number().positive('Quantity added to stock must be positive'),
  costPrice: z.coerce.number().optional().nullable(),
});

const stockInBatchSchema = z.object({
  locationId: z.string().min(1, 'Location is required'),
  batchNumber: z.string().optional(),
  supplierId: z.string().optional().nullable(),
  note: z.string().optional(),
  items: z.array(stockInItemSchema).min(1, 'Batch must contain at least 1 item line'),
});

export const stockInSchema = z.union([stockInSingleSchema, stockInBatchSchema]);

const stockOutSingleSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  fromLocationId: z.string().min(1, 'From location is required'),
  toLocationId: z.string().optional().nullable(),
  quantityRequested: z.coerce.number().positive('Quantity must be greater than 0'),
  note: z.string().optional(),
  referenceInvoice: z.string().trim().max(120).optional().nullable(),
  invoiceDate: z.string().trim().optional().nullable(),
})

const stockOutItemSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  quantityRequested: z.coerce.number().positive('Quantity must be greater than 0'),
});

const stockOutBatchSchema = z.object({
  fromLocationId: z.string().min(1, 'From location is required'),
  toLocationId: z.string().optional().nullable(),
  note: z.string().optional(),
  referenceInvoice: z.string().trim().max(120).optional().nullable(),
  invoiceDate: z.string().trim().optional().nullable(),
  items: z.array(stockOutItemSchema).min(1, 'Batch must contain at least 1 item line'),
});

export const stockOutRequestSchema = z.union([stockOutSingleSchema, stockOutBatchSchema]);

const stockSendItemSchema = z.object({
  variantId: z.string().min(1, 'Variant is required'),
  quantityDispatched: z.coerce.number().positive('Quantity must be greater than 0'),
})

export const stockSendCreateSchema = z.object({
  fromLocationId: z.string().min(1, 'From location is required'),
  toLocationId: z.string().min(1, 'To location is required'),
  note: z.string().trim().max(500).optional().nullable(),
  referenceInvoice: z.string().trim().max(120).optional().nullable(),
  invoiceDate: z.string().trim().optional().nullable(),
  items: z.array(stockSendItemSchema).min(1, 'At least one line is required'),
})

// V2: Hierarchical variant-based stock send (productColorId + StockVariant)
const stockSendV2ItemSchema = z.object({
  productColorId: z.string().min(1, 'Product color variant is required'),
  quantityDispatched: z.coerce.number().positive('Quantity must be greater than 0'),
})

export const stockSendV2CreateSchema = z.object({
  fromLocationId: z.string().min(1, 'From location is required'),
  toLocationId: z.string().min(1, 'To location is required'),
  note: z.string().trim().max(500).optional().nullable(),
  referenceInvoice: z.string().trim().max(120).optional().nullable(),
  invoiceDate: z.string().trim().optional().nullable(),
  items: z.array(stockSendV2ItemSchema).min(1, 'At least one line is required'),
})

export const stockSendAcknowledgeSchema = z.object({
  action: z.literal('acknowledge'),
  quantityReceived: z.coerce.number().positive('Received quantity must be greater than 0'),
  discrepancyReason: z.string().trim().max(500).optional().nullable(),
  acknowledgeNote: z.string().trim().max(500).optional().nullable(),
})

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(100, 'Category name is too long'),
  slug: z
    .string()
    .trim()
    .min(1, 'Category slug is required')
    .max(100, 'Category slug is too long')
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase letters, numbers, and hyphens only'),
  color: z.string().trim().regex(/^#[0-9A-F]{6}$/i, 'Invalid hex color').default('#6366f1'),
  icon: z
    .string()
    .trim()
    .max(8, 'Icon must be short')
    .optional()
    .transform((value) => value || null),
})

export const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required').max(120, 'Supplier name is too long'),
  contact: optionalTrimmedString,
  email: optionalEmail,
  phone: optionalTrimmedString,
  address: optionalTrimmedString,
  isActive: z.boolean().optional().default(true),
})

export const customerOrderSchema = z.object({
  variantId: z.string().trim().min(1, 'Variant is required'),
  customerName: z.string().trim().min(2, 'Customer name is required').max(120, 'Customer name is too long'),
  customerEmail: z.string().trim().email('Valid email is required'),
  customerPhone: phoneNumberOrEmpty,
  quantity: z.coerce.number().positive('Quantity must be greater than 0').max(100000, 'Quantity is too large'),
  colorPreference: optionalTrimmedString,
  note: z.string().trim().max(1000, 'Note is too long').optional().transform((value) => value || null),
  language: z.enum(['en', 'si', 'ta']).optional().default('en'),
})

/** Password for admin-created users: required, no defaults in API. */
export const adminCreateUserPasswordSchema = z
  .string()
  .min(7, 'Password must be at least 7 characters')
  .max(128, 'Password is too long')

export const customerSignupSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required').max(120, 'Name is too long'),
    email: z.string().trim().email('Valid email is required'),
    phone: phoneNumberOrEmpty,
    password: z.string().min(7, 'Password must be at least 7 characters').max(100, 'Password is too long'),
    confirmPassword: z.string().min(7, 'Please confirm your password'),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })
