import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export const useSyncStore = defineStore('sync', () => {
  const online = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
  const pendingCount = ref(0)
  const lastSyncedAt = ref<string | null>(null)
  const syncing = ref(false)

  const statusLabel = computed(() => {
    if (!online.value) return '离线模式'
    if (syncing.value) return '同步中'
    return '已连接'
  })

  function updateOnlineStatus(value: boolean): void {
    online.value = value
  }

  return { online, pendingCount, lastSyncedAt, syncing, statusLabel, updateOnlineStatus }
})
