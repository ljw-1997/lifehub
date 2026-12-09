import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import App from './App.vue'
import router from '@/app/router'
import { initializeLocalDatabase } from '@/services/database/local-db'
import './styles/variables.css'
import './styles/global.css'
import './styles/responsive.css'
import './styles/business-modules.css'

async function bootstrap(): Promise<void> {
  try {
    await initializeLocalDatabase()
  } catch (error) {
    console.error('LifeHub 本地数据库初始化失败：', error)
  }

  const app = createApp(App)
  app.use(createPinia())
  app.use(router)
  app.use(ElementPlus, { size: 'default' })
  await router.isReady()
  app.mount('#app')
}

void bootstrap()
