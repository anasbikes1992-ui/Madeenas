import { NextRequest } from 'next/server'
import * as fs from 'fs/promises'
import * as path from 'path'
import { auth } from '@/lib/auth'
import { fail, ok } from '@/lib/api-response'

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

export async function POST(request: NextRequest) {
  const session = await auth()
  if (!session) return fail('Unauthorized', 401, 'UNAUTHORIZED')

  const formData = await request.formData()
  const file = formData.get('file') as File
  if (!file) return fail('No file provided', 400, 'VALIDATION_ERROR')

  const maxBytes = 5 * 1024 * 1024
  if (file.size > maxBytes) {
    return fail('File too large (max 5MB)', 400, 'FILE_TOO_LARGE')
  }

  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
  if (file.type && !allowed.has(file.type)) {
    return fail('Only JPEG, PNG, WebP, or GIF images are allowed', 400, 'INVALID_MIME')
  }

  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)

  // Standalone local disk storage (works without Supabase Storage)
  if (!process.env.VERCEL) {
    try {
      const ext = EXT_BY_MIME[file.type] ?? 'png'
      const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.[^.]+$/, '')
      const outName = `${Date.now()}-${safeBase.slice(0, 40)}.${ext}`
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'products')
      await fs.mkdir(uploadDir, { recursive: true })
      await fs.writeFile(path.join(uploadDir, outName), buffer)
      return ok({ url: `/uploads/products/${outName}` })
    } catch (err) {
      console.warn('[upload] Local disk write failed, falling back to base64:', err)
    }
  }

  const base64 = `data:${file.type};base64,${buffer.toString('base64')}`
  return ok({ url: base64 })
}
