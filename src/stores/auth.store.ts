import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '@/services/supabase/client'
import { ensureOwnProfile } from '@/services/repositories/profile.repository'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const errorMessage = ref('')
  let authSubscription: { unsubscribe: () => void } | null = null

  const user = computed<User | null>(() => session.value?.user ?? null)
  const isAuthenticated = computed(() => Boolean(session.value?.user))
  const isConfigured = computed(() => isSupabaseConfigured)

  async function initialize(): Promise<void> {
    if (initialized.value) return

    if (!supabase) {
      initialized.value = true
      return
    }

    loading.value = true
    try {
      const { data, error } = await supabase.auth.getSession()
      if (error) throw error
      session.value = data.session
      if (data.session?.user) {
        void ensureOwnProfile(data.session.user).catch((profileError: unknown) => {
          // Authentication must remain available even while the schema migration is pending.
          console.warn('LifeHub profile upsert skipped:', profileError)
        })
      }

      const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        session.value = nextSession
        const signedInUser = nextSession?.user
        if (signedInUser) {
          // Do not await network I/O inside Supabase's auth callback.
          queueMicrotask(() => {
            void ensureOwnProfile(signedInUser).catch((profileError: unknown) => {
              console.warn('LifeHub profile upsert skipped:', profileError)
            })
          })
        }
      })
      authSubscription?.unsubscribe()
      authSubscription = listener.subscription
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '读取登录状态失败。'
    } finally {
      initialized.value = true
      loading.value = false
    }
  }

  async function signInWithGitHub(): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase 尚未配置。请复制 .env.example 为 .env.local 并填写项目地址和 Publishable Key。')
    }

    errorMessage.value = ''
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo },
    })

    if (error) {
      errorMessage.value = error.message
      throw error
    }
  }

  async function signOut(): Promise<void> {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    session.value = null
  }

  return {
    session,
    user,
    initialized,
    loading,
    errorMessage,
    isAuthenticated,
    isConfigured,
    initialize,
    signInWithGitHub,
    signOut,
  }
})
