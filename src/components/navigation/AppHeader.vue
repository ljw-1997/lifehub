<script setup lang="ts">
import { computed } from 'vue'
import { Menu, LogOut } from 'lucide-vue-next'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth.store'
import SyncStatus from '@/components/common/SyncStatus.vue'

const emit = defineEmits<{ toggleMenu: [] }>()
const authStore = useAuthStore()
const displayName = computed(() => {
  const metadata = authStore.user?.user_metadata
  return String(metadata?.user_name ?? metadata?.preferred_username ?? metadata?.name ?? '个人工作台')
})
const avatarUrl = computed(() => String(authStore.user?.user_metadata?.avatar_url ?? ''))

async function handleSignOut(): Promise<void> {
  try {
    await ElMessageBox.confirm('确定退出 LifeHub 当前账号吗？', '退出登录', {
      confirmButtonText: '退出',
      cancelButtonText: '取消',
      type: 'warning',
    })
    await authStore.signOut()
    ElMessage.success('已退出登录')
    window.location.hash = '#/login'
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '退出登录失败')
    }
  }
}
</script>

<template>
  <header class="app-header">
    <div class="header-left">
      <button class="icon-button menu-toggle" aria-label="打开菜单" @click="emit('toggleMenu')">
        <Menu :size="20" />
      </button>
      <div class="breadcrumb-kicker">PERSONAL SPACE</div>
    </div>
    <div class="header-actions">
      <SyncStatus />
      <div class="header-user">
        <img v-if="avatarUrl" :src="avatarUrl" alt="用户头像" class="user-avatar" />
        <div v-else class="user-avatar avatar-fallback">{{ displayName.slice(0, 1).toUpperCase() }}</div>
        <span class="header-user-name">{{ displayName }}</span>
      </div>
      <button class="icon-button logout-button" aria-label="退出登录" title="退出登录" @click="handleSignOut">
        <LogOut :size="17" />
      </button>
    </div>
  </header>
</template>
