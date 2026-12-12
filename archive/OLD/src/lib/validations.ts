import * as z from 'zod';

export const productVariantSchema = z.object({
  sku: z.string().min(1, 'SKU is required'),
  colorName: z.string().min(1, 'Color name is required'),
  colorHex: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Must be a valid hex color'),
  stockUnit: z.string().min(1, 'Stock unit is required'),
  stockUnitLabel: z.string().min(1, 'Stock unit label is required'),
  altUnit: z.string().optional(),
  altUnitLabel: z.string().optional(),
  saleUnit: z.string().min(1, 'Sale unit is required'),
  saleUnitLabel: z.string().min(1, 'Sale unit label is required'),
  saleToStockFactor: z.coerce.number().min(0, 'Must be a positive number'),
  costPrice: z.coerce.number().min(0, 'Must be a positive number'),
  salePrice: z.coerce.number().min(0, 'Must be a positive number'),
  lowStockAt: z.coerce.number().min(0, 'Must be a positive number'),
});

export const productSchema = z.object({
  name: z.string().min(1, 'Product name is required'),
  categoryId: z.string().min(1, 'Category is required'),
  description: z.string().optional(),
  variants: z.array(productVariantSchema).min(1, 'At least one variant is required'),
});

export type ProductFormValues = z.infer<typeof productSchema>;
