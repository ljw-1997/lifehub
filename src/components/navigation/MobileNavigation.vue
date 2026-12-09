<script setup lang="ts">
import { BookOpen, CalendarDays, Folder, House, MoreHorizontal, Wallet } from 'lucide-vue-next'
import { useRoute } from 'vue-router'

const route = useRoute()
const items = [
  { label: '首页', to: '/dashboard', icon: House },
  { label: '记录', to: '/daily', icon: CalendarDays },
  { label: '资源', to: '/resources', icon: Folder },
  { label: '记账', to: '/finance', icon: Wallet },
  { label: '更多', to: '/knowledge', icon: BookOpen },
]
</script>

<template>
  <nav class="mobile-navigation" aria-label="手机底部导航">
    <RouterLink
      v-for="item in items"
      :key="item.to"
      :to="item.to"
      class="mobile-nav-item"
      :class="{ active: route.path === item.to || (item.to === '/knowledge' && route.path === '/settings') }"
    >
      <component :is="item.icon" :size="19" />
      <span>{{ item.label }}</span>
    </RouterLink>
    <RouterLink to="/settings" class="mobile-nav-item" :class="{ active: route.path === '/settings' }">
      <MoreHorizontal :size="19" />
      <span>设置</span>
    </RouterLink>
  </nav>
</template>
