<script setup lang="ts">
import { BookOpen, CalendarDays, Folder, LayoutDashboard, Settings, Wallet, X } from 'lucide-vue-next'
import { useRoute } from 'vue-router'

const props = defineProps<{ mobileOpen?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const route = useRoute()

const navItems = [
  { label: '首页概览', to: '/dashboard', icon: LayoutDashboard },
  { label: '每日记录', to: '/daily', icon: CalendarDays },
  { label: '资源管理', to: '/resources', icon: Folder },
  { label: '记账管理', to: '/finance', icon: Wallet },
  { label: '知识总结', to: '/knowledge', icon: BookOpen },
]

const secondaryItems = [
  { label: '系统设置', to: '/settings', icon: Settings },
]
</script>

<template>
  <div v-if="props.mobileOpen" class="mobile-sidebar-backdrop" @click="emit('close')" />
  <aside class="app-sidebar" :class="{ 'is-mobile-open': props.mobileOpen }">
    <div class="brand-row">
      <div class="brand-mark">L</div>
      <div class="brand-copy">
        <strong>LifeHub</strong>
        <span>PERSONAL WORKSPACE</span>
      </div>
      <button class="icon-button sidebar-close" aria-label="关闭菜单" @click="emit('close')">
        <X :size="19" />
      </button>
    </div>

    <div class="sidebar-section-label">工作空间</div>
    <nav class="sidebar-nav" aria-label="主导航">
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="sidebar-link"
        :class="{ active: route.path === item.to }"
        @click="emit('close')"
      >
        <component :is="item.icon" :size="18" :stroke-width="1.8" />
        <span>{{ item.label }}</span>
      </RouterLink>
    </nav>

    <div class="sidebar-spacer" />
    <div class="sidebar-section-label">偏好设置</div>
    <nav class="sidebar-nav" aria-label="设置导航">
      <RouterLink
        v-for="item in secondaryItems"
        :key="item.to"
        :to="item.to"
        class="sidebar-link"
        :class="{ active: route.path === item.to }"
        @click="emit('close')"
      >
        <component :is="item.icon" :size="18" :stroke-width="1.8" />
        <span>{{ item.label }}</span>
      </RouterLink>
    </nav>

    <div class="sidebar-footer">
      <div class="sidebar-footer-icon">✦</div>
      <div>
        <strong>保持简单，持续积累</strong>
        <span>让重要的事情有迹可循。</span>
      </div>
    </div>
  </aside>
</template>
