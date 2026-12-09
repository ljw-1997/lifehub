import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

// Accept only Supabase's browser-safe publishable key format. This prevents
// accidentally compiling a server-side secret/service_role key into public JS.
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseUrl.startsWith('https://') &&
  !supabaseUrl.includes('YOUR_PROJECT_REF') &&
  publishableKey?.startsWith('sb_publishable_') &&
  !publishableKey.includes('REPLACE_ME'),
)

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl!, publishableKey!, {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
      db: { schema: 'public' },
      global: {
        headers: { 'X-Client-Info': 'lifehub-web/0.2.0' },
      },
    })
  : null

export function requireSupabase(): SupabaseClient<Database> {
  if (!supabase) {
    throw new Error('Supabase 尚未配置。请检查 .env.local 中的项目 URL 和 Publishable Key。')
  }
  return supabase
}
