import { createBrowserClient, createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { type NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { env, publicEnv } from '@/lib/env'

const supabaseUrl = publicEnv.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY
const isConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('[PROJECT-REF]')

let _publicClient: SupabaseClient | null = null
let _adminClient: SupabaseClient | null = null

export function getSupabasePublicClient(): SupabaseClient | null {
  if (!isConfigured) return null
  _publicClient ??= createClient(supabaseUrl, supabaseAnonKey)
  return _publicClient
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!isConfigured || !env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SERVICE_ROLE_KEY.includes('[SUPABASE-')) {
    return null
  }
  _adminClient ??= createClient(supabaseUrl, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return _adminClient
}

export function createBrowserSupabaseClient() {
  if (!isConfigured) return null
  return createBrowserClient(supabaseUrl, supabaseAnonKey)
}

export async function createServerSupabaseClient() {
  if (!isConfigured) return null
  const cookieStore = await cookies()

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // No-op in contexts where setting cookies is not supported.
        }
      },
    },
  })
}

export function createMiddlewareSupabaseClient(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  if (!isConfigured) {
    return { client: null, response }
  }

  const client = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })

        response = NextResponse.next({ request })

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  return { client, response }
}

export async function uploadProductImage(
  file: Buffer | Blob,
  fileName: string,
  contentType: string
): Promise<string | null> {
  const admin = getSupabaseAdminClient()
  if (!admin) return null

  const { data, error } = await admin.storage
    .from('product-images')
    .upload(`products/${Date.now()}-${fileName}`, file, {
      contentType,
      upsert: false,
    })
  if (error) {
    console.error('Upload error:', error)
    return null
  }
  const {
    data: { publicUrl },
  } = admin.storage.from('product-images').getPublicUrl(data.path)
  return publicUrl
}
