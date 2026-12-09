import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { isSupabaseConfigured } from '@/services/supabase/client'

const LOCAL_PREVIEW_USER_ID = 'lifehub-local-preview'

export function useBusinessContext() {
  const authStore = useAuthStore()
  const userId = computed(() => authStore.user?.id ?? LOCAL_PREVIEW_USER_ID)
  const cloudEnabled = computed(() => authStore.isAuthenticated && isSupabaseConfigured)
  const mode = computed(() => ({ cloud: cloudEnabled.value }))

  return { userId, cloudEnabled, mode }
}
