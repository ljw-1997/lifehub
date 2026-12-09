<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { Cloud, CloudOff, RefreshCw } from 'lucide-vue-next'
import { useSyncStore } from '@/stores/sync.store'
import { isSupabaseConfigured } from '@/services/supabase/client'

const syncStore = useSyncStore()

function updateOnline(): void {
  syncStore.updateOnlineStatus(navigator.onLine)
}

onMounted(() => {
  window.addEventListener('online', updateOnline)
  window.addEventListener('offline', updateOnline)
  updateOnline()
})

onUnmounted(() => {
  window.removeEventListener('online', updateOnline)
  window.removeEventListener('offline', updateOnline)
})
</script>

<template>
  <div class="sync-status" :title="!isSupabaseConfigured ? '尚未配置云端服务' : syncStore.statusLabel">
    <CloudOff v-if="!syncStore.online" :size="15" />
    <RefreshCw v-else-if="syncStore.syncing" :size="15" class="spin" />
    <Cloud v-else :size="15" />
    <span v-if="!isSupabaseConfigured">云端未配置</span>
    <span v-else-if="!syncStore.online">离线</span>
    <span v-else>已连接</span>
  </div>
</template>
