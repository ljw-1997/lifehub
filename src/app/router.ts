import { createRouter, createWebHashHistory } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'
import LoginView from '@/features/auth/LoginView.vue'
import { useAuthStore } from '@/stores/auth.store'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { guestOnly: true },
    },
    {
      path: '/',
      component: MainLayout,
      meta: { requiresAuth: true },
      children: [
        { path: '', redirect: '/dashboard' },
        {
          path: 'dashboard',
          name: 'dashboard',
          component: () => import('@/features/dashboard/DashboardView.vue'),
        },
        {
          path: 'daily',
          name: 'daily',
          component: () => import('@/features/daily/DailyView.vue'),
        },
        {
          path: 'resources',
          name: 'resources',
          component: () => import('@/features/resources/ResourcesView.vue'),
        },
        {
          path: 'finance',
          name: 'finance',
          component: () => import('@/features/finance/FinanceView.vue'),
        },
        {
          path: 'knowledge',
          name: 'knowledge',
          component: () => import('@/features/knowledge/KnowledgeView.vue'),
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/features/settings/SettingsView.vue'),
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  await authStore.initialize()

  // Allow a UI preview before Supabase credentials are configured.
  // Once configured, protected routes require a valid Supabase session.
  if (to.meta.requiresAuth && authStore.isConfigured && !authStore.isAuthenticated) {
    return { name: 'login' }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'dashboard' }
  }

  return true
})

export default router
