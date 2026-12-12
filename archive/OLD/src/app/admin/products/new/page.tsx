'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { productSchema, ProductFormValues } from '@/lib/validations';
import { 
  Plus, 
  Trash2, 
  Save, 
  ArrowLeft,
  Loader2,
  Package
} from 'lucide-react';
import Link from 'next/link';

export default function NewProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [isFetchingCategories, setIsFetchingCategories] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '',
      categoryId: '',
      description: '',
      variants: [
        {
          sku: '',
          colorName: '',
          colorHex: '#000000',
          stockUnit: '',
          stockUnitLabel: '',
          altUnit: '',
          altUnitLabel: '',
          saleUnit: '',
          saleUnitLabel: '',
          saleToStockFactor: 1,
          costPrice: 0,
          salePrice: 0,
          lowStockAt: 0,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'variants',
  });

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setIsFetchingCategories(true);
        // Mocked or real endpoint depending on the backend, failing gracefully
        const res = await fetch('/api/categories');
        if (res.ok) {
          const data = await res.json();
          setCategories(data);
        } else {
          // Fallback or empty
          setCategories([{ id: 'cat_1', name: 'Electronics' }, { id: 'cat_2', name: 'Clothing' }]);
        }
      } catch (err) {
        setCategories([{ id: 'cat_1', name: 'Electronics' }, { id: 'cat_2', name: 'Clothing' }]);
      } finally {
        setIsFetchingCategories(false);
      }
    };
    
    fetchCategories();
  }, []);

  const onSubmit = async (data: ProductFormValues) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        throw new Error('Failed to create product');
      }

      router.push('/admin/products');
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link 
              href="/admin/products" 
              className="inline-flex items-center text-sm text-slate-500 hover:text-indigo-600 transition-colors mb-2"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back to Products
            </Link>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Create New Product</h1>
            <p className="text-slate-500 mt-1">Add a new product and its variants to your catalog.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push('/admin/products')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-all shadow-sm"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit(onSubmit)}
              disabled={isSubmitting}
              className="inline-flex items-center px-5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Save Product
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          
          {/* Master Section */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-200 bg-slate-50/50 flex items-center gap-2">
              <Package className="w-5 h-5 text-indigo-500" />
              <h2 className="text-lg font-semibold text-slate-900">Product Details</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Product Name */}
              <div className="space-y-2 md:col-span-1">
                <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  {...register('name')}
                  placeholder="e.g. Premium Cotton T-Shirt"
                  className="w-full px-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow outline-none"
                />
                {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
              </div>

              {/* Category */}
              <div className="space-y-2 md:col-span-1">
                <label htmlFor="categoryId" className="block text-sm font-medium text-slate-700">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  id="categoryId"
                  {...register('categoryId')}
                  className="w-full px-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow outline-none bg-white"
                  disabled={isFetchingCategories}
                >
                  <option value="">Select a category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {errors.categoryId && <p className="text-sm text-red-500">{errors.categoryId.message}</p>}
              </div>

              {/* Description */}
              <div className="space-y-2 md:col-span-2">
                <label htmlFor="description" className="block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  id="description"
                  {...register('description')}
                  rows={4}
                  placeholder="Describe your product..."
                  className="w-full px-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-shadow outline-none resize-y"
                />
                {errors.description && <p className="text-sm text-red-500">{errors.description.message}</p>}
              </div>

            </div>
          </div>

          {/* Variants Section (Detail) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Product Variants</h2>
                <p className="text-sm text-slate-500">Add SKUs, colors, pricing, and inventory settings.</p>
              </div>
              <button
                type="button"
                onClick={() => append({
                  sku: '',
                  colorName: '',
                  colorHex: '#000000',
                  stockUnit: '',
                  stockUnitLabel: '',
                  altUnit: '',
                  altUnitLabel: '',
                  saleUnit: '',
                  saleUnitLabel: '',
                  saleToStockFactor: 1,
                  costPrice: 0,
                  salePrice: 0,
                  lowStockAt: 0,
                })}
                className="inline-flex items-center px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Variant
              </button>
            </div>

            {errors.variants?.message && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                {errors.variants.message}
              </div>
            )}

            <div className="space-y-6">
              {fields.map((field, index) => (
                <div key={field.id} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative group transition-all hover:border-indigo-300 hover:shadow-md">
                  
                  {/* Variant Header */}
                  <div className="px-6 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                    <h3 className="font-semibold text-slate-700">Variant #{index + 1}</h3>
                    {fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="text-slate-400 hover:text-red-600 transition-colors focus:outline-none p-1 rounded hover:bg-red-50"
                        title="Remove Variant"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-5">
                    
                    {/* First Row: SKU & Color */}
                    <div className="md:col-span-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">SKU *</label>
                      <input
                        {...register(`variants.${index}.sku` as const)}
                        type="text"
                        placeholder="e.g. TSHIRT-BLK-M"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.sku && <p className="text-xs text-red-500">{errors.variants[index]?.sku?.message}</p>}
                    </div>

                    <div className="md:col-span-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Color Name *</label>
                      <input
                        {...register(`variants.${index}.colorName` as const)}
                        type="text"
                        placeholder="e.g. Midnight Black"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.colorName && <p className="text-xs text-red-500">{errors.variants[index]?.colorName?.message}</p>}
                    </div>

                    <div className="md:col-span-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Color Hex *</label>
                      <div className="flex items-center gap-2 h-[38px]">
                        <input
                          {...register(`variants.${index}.colorHex` as const)}
                          type="color"
                          className="h-full w-12 rounded border border-slate-300 cursor-pointer p-0.5"
                        />
                        <input
                          {...register(`variants.${index}.colorHex` as const)}
                          type="text"
                          placeholder="#000000"
                          className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none uppercase"
                        />
                      </div>
                      {errors.variants?.[index]?.colorHex && <p className="text-xs text-red-500">{errors.variants[index]?.colorHex?.message}</p>}
                    </div>

                    {/* Divider */}
                    <div className="col-span-full h-px bg-slate-100 my-2"></div>

                    {/* Second Row: Units & Stock */}
                    <div className="md:col-span-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Stock Unit *</label>
                      <input
                        {...register(`variants.${index}.stockUnit` as const)}
                        type="text"
                        placeholder="e.g. PC"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.stockUnit && <p className="text-xs text-red-500">{errors.variants[index]?.stockUnit?.message}</p>}
                    </div>
                    <div className="md:col-span-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Stock Lbl *</label>
                      <input
                        {...register(`variants.${index}.stockUnitLabel` as const)}
                        type="text"
                        placeholder="e.g. Pieces"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.stockUnitLabel && <p className="text-xs text-red-500">{errors.variants[index]?.stockUnitLabel?.message}</p>}
                    </div>

                    <div className="md:col-span-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Alt Unit</label>
                      <input
                        {...register(`variants.${index}.altUnit` as const)}
                        type="text"
                        placeholder="e.g. BOX"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>
                    <div className="md:col-span-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Alt Lbl</label>
                      <input
                        {...register(`variants.${index}.altUnitLabel` as const)}
                        type="text"
                        placeholder="e.g. Boxes"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                    </div>

                    <div className="md:col-span-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Sale Unit *</label>
                      <input
                        {...register(`variants.${index}.saleUnit` as const)}
                        type="text"
                        placeholder="e.g. PC"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.saleUnit && <p className="text-xs text-red-500">{errors.variants[index]?.saleUnit?.message}</p>}
                    </div>
                    <div className="md:col-span-3 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Sale Lbl *</label>
                      <input
                        {...register(`variants.${index}.saleUnitLabel` as const)}
                        type="text"
                        placeholder="e.g. Pieces"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.saleUnitLabel && <p className="text-xs text-red-500">{errors.variants[index]?.saleUnitLabel?.message}</p>}
                    </div>

                    <div className="md:col-span-6 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Sale to Stock Factor *</label>
                      <input
                        {...register(`variants.${index}.saleToStockFactor` as const)}
                        type="number"
                        step="0.01"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.saleToStockFactor && <p className="text-xs text-red-500">{errors.variants[index]?.saleToStockFactor?.message}</p>}
                    </div>

                    {/* Divider */}
                    <div className="col-span-full h-px bg-slate-100 my-2"></div>

                    {/* Third Row: Pricing & Alerts */}
                    <div className="md:col-span-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Cost Price *</label>
                      <div className="relative">
                        <span className="absolute left-3 top-2 text-slate-400 text-sm">$</span>
                        <input
                          {...register(`variants.${index}.costPrice` as const)}
                          type="number"
                          step="0.01"
                          className="w-full pl-7 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                        />
                      </div>
                      {errors.variants?.[index]?.costPrice && <p className="text-xs text-red-500">{errors.variants[index]?.costPrice?.message}</p>}
                    </div>

                    <div className="md:col-span-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Sale Price *</label>
                      <div className="relative">
                        <span className="absolute left-3 top-2 text-slate-400 text-sm">$</span>
                        <input
                          {...register(`variants.${index}.salePrice` as const)}
                          type="number"
                          step="0.01"
                          className="w-full pl-7 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                        />
                      </div>
                      {errors.variants?.[index]?.salePrice && <p className="text-xs text-red-500">{errors.variants[index]?.salePrice?.message}</p>}
                    </div>

                    <div className="md:col-span-4 space-y-2">
                      <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider">Low Stock Alert At *</label>
                      <input
                        {...register(`variants.${index}.lowStockAt` as const)}
                        type="number"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                      />
                      {errors.variants?.[index]?.lowStockAt && <p className="text-xs text-red-500">{errors.variants[index]?.lowStockAt?.message}</p>}
                    </div>

                  </div>
                </div>
              ))}
            </div>
            
            {fields.length === 0 && (
              <div className="text-center py-12 bg-white rounded-xl border border-slate-200 border-dashed">
                <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-lg font-medium text-slate-900">No variants added</h3>
                <p className="text-slate-500 mb-4 mt-1">Every product must have at least one variant.</p>
                <button
                  type="button"
                  onClick={() => append({
                    sku: '',
                    colorName: '',
                    colorHex: '#000000',
                    stockUnit: '',
                    stockUnitLabel: '',
                    altUnit: '',
                    altUnitLabel: '',
                    saleUnit: '',
                    saleUnitLabel: '',
                    saleToStockFactor: 1,
                    costPrice: 0,
                    salePrice: 0,
                    lowStockAt: 0,
                  })}
                  className="inline-flex items-center px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Variant
                </button>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
