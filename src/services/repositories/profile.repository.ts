import type { User } from '@supabase/supabase-js'
import { supabase } from '@/services/supabase/client'

/**
 * Store a small, non-authoritative copy of public GitHub profile fields.
 * Authorization must never depend on user_metadata or this profile row.
 */
export async function ensureOwnProfile(user: User): Promise<void> {
  if (!supabase) return

  const metadata = user.user_metadata ?? {}
  const githubUsername = firstString(100, metadata.user_name, metadata.preferred_username, metadata.nickname)
  const displayName = firstString(120, metadata.full_name, metadata.name, githubUsername)
  const avatarUrl = safeHttpUrl(firstString(2048, metadata.avatar_url, metadata.picture))

  const { error } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      github_username: githubUsername,
      display_name: displayName,
      avatar_url: avatarUrl,
    },
    { onConflict: 'id' },
  )

  if (error) throw error
}

function firstString(maxLength: number, ...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim().slice(0, maxLength)
  }
  return null
}

function safeHttpUrl(value: string | null): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}
