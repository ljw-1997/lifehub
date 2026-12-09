<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { BookOpen, Cloud, Database, Github, HardDrive, LogOut, ShieldCheck, Smartphone } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth.store'
import { isSupabaseConfigured, requireSupabase } from '@/services/supabase/client'
import { localDatabaseReady } from '@/services/database/local-db'

const authStore = useAuthStore()
const router = useRouter()
const githubName = computed(() => String(
  authStore.user?.user_metadata?.user_name ?? authStore.user?.user_metadata?.preferred_username ?? '尚未登录',
))

type SchemaProbeState = 'checking' | 'ready' | 'unconfigured' | 'unavailable'
const schemaProbeState = ref<SchemaProbeState>('checking')
const schemaProbeMessage = ref('')

onMounted(() => {
  void probeProfileTable()
})

async function probeProfileTable(): Promise<void> {
  if (!isSupabaseConfigured) {
    schemaProbeState.value = 'unconfigured'
    schemaProbeMessage.value = '请先配置 Supabase 项目 URL 和 Publishable Key。'
    return
  }
  if (!authStore.user) {
    schemaProbeState.value = 'unavailable'
    schemaProbeMessage.value = '登录后才能通过 RLS 验证用户资料表访问权限。'
    return
  }

  schemaProbeState.value = 'checking'
  schemaProbeMessage.value = ''
  try {
    const { error } = await requireSupabase()
      .from('profiles')
      .select('id')
      .eq('id', authStore.user.id)
      .maybeSingle()
    if (error) throw error
    schemaProbeState.value = 'ready'
    schemaProbeMessage.value = 'profiles 表可通过当前登录会话访问。请继续运行迁移后的完整 SQL 验证和双账号隔离测试。'
  } catch (error) {
    schemaProbeState.value = 'unavailable'
    schemaProbeMessage.value = error instanceof Error ? error.message : '无法验证 Supabase 数据库。'
  }
}

async function signOut(): Promise<void> {
  try {
    await ElMessageBox.confirm('确定退出当前账号吗？', '退出登录', { type: 'warning' })
    await authStore.signOut()
    await router.replace('/login')
    ElMessage.success('已退出登录')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(error instanceof Error ? error.message : '退出失败')
    }
  }
}
</script>

<template>
  <div class="settings-page">
    <div class="page-heading">
      <div class="section-eyebrow">PREFERENCES</div>
      <h1>系统设置</h1>
      <p>管理账号状态、云端连接与本地应用信息。</p>
    </div>

    <section class="settings-section">
      <h2>账号与安全</h2>
      <div class="settings-card">
        <div class="settings-row">
          <div class="settings-icon"><Github :size="19" /></div>
          <div class="settings-copy"><strong>GitHub 账号</strong><span>{{ githubName }}</span></div>
          <el-tag :type="authStore.isAuthenticated ? 'success' : 'info'" effect="light">
            {{ authStore.isAuthenticated ? '已登录' : '预览模式' }}
          </el-tag>
        </div>
        <div class="settings-row">
          <div class="settings-icon"><ShieldCheck :size="19" /></div>
          <div class="settings-copy"><strong>云端认证</strong><span>Supabase Auth · GitHub OAuth · PKCE</span></div>
          <el-tag :type="isSupabaseConfigured ? 'success' : 'warning'" effect="light">
            {{ isSupabaseConfigured ? '已配置' : '待配置' }}
          </el-tag>
        </div>
        <div class="settings-row">
          <div class="settings-icon"><Cloud :size="19" /></div>
          <div class="settings-copy"><strong>云端数据服务</strong><span>Supabase PostgreSQL · RLS · 私有 Storage Bucket</span><small v-if="schemaProbeMessage">{{ schemaProbeMessage }}</small></div>
          <el-tag :type="schemaProbeState === 'ready' ? 'success' : schemaProbeState === 'checking' ? 'info' : 'warning'" effect="light">
            {{ schemaProbeState === 'ready' ? '资料表可访问' : schemaProbeState === 'checking' ? '检测中' : schemaProbeState === 'unconfigured' ? '待配置' : '待检查' }}
          </el-tag>
        </div>
      </div>
    </section>

    <section class="settings-section">
      <h2>应用与存储</h2>
      <div class="settings-card">
        <div class="settings-row">
          <div class="settings-icon"><Database :size="19" /></div>
          <div class="settings-copy"><strong>本地数据库</strong><span>IndexedDB · Dexie · lifehub-local</span></div>
          <el-tag :type="localDatabaseReady ? 'success' : 'danger'" effect="light">
            {{ localDatabaseReady ? '已初始化' : '初始化失败' }}
          </el-tag>
        </div>
        <div class="settings-row">
          <div class="settings-icon"><Smartphone :size="19" /></div>
          <div class="settings-copy"><strong>渐进式 Web 应用</strong><span>支持安装到设备桌面，缓存应用外壳</span></div>
          <el-tag type="success" effect="light">已配置</el-tag>
        </div>
        <div class="settings-row">
          <div class="settings-icon"><BookOpen :size="19" /></div>
          <div class="settings-copy"><strong>知识库编辑器</strong><span>Tiptap 3 · MIT 开源 · 结构化 JSON</span></div>
          <el-tag type="success" effect="light">已接入</el-tag>
        </div>
        <div class="settings-row">
          <div class="settings-icon"><HardDrive :size="19" /></div>
          <div class="settings-copy"><strong>备份与恢复</strong><span>完整 JSON / ZIP 备份将在后续阶段实现</span></div>
          <el-tag type="info" effect="light">待开发</el-tag>
        </div>
      </div>
    </section>

    <div v-if="authStore.isAuthenticated" class="settings-actions">
      <el-button type="danger" plain @click="signOut"><LogOut :size="16" />退出登录</el-button>
    </div>

    <el-alert
      title="安全提示"
      description="公开的 GitHub 仓库只保存前端源码。Supabase Secret Key / service_role Key 不得写入 VITE_ 环境变量，也不得提交到 GitHub。每张业务表必须启用 RLS。"
      type="warning"
      :closable="false"
      show-icon
    />
  </div>
</template>
