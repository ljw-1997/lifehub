<script setup lang="ts">
import { ref } from 'vue'
import AppSidebar from '@/components/navigation/AppSidebar.vue'
import AppHeader from '@/components/navigation/AppHeader.vue'
import MobileNavigation from '@/components/navigation/MobileNavigation.vue'

const mobileMenuOpen = ref(false)
</script>

<template>
  <div class="app-shell">
    <AppSidebar :mobile-open="mobileMenuOpen" @close="mobileMenuOpen = false" />
    <div class="app-main">
      <AppHeader @toggle-menu="mobileMenuOpen = !mobileMenuOpen" />
      <main class="page-content">
        <RouterView />
      </main>
      <MobileNavigation />
    </div>
  </div>
</template>
