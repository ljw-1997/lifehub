<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Github, ShieldCheck, Sparkles } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth.store'

const authStore = useAuthStore()
const router = useRouter()
const signingIn = ref(false)

async function signIn(): Promise<void> {
  signingIn.value = true
  try {
    await authStore.signInWithGitHub()
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : 'GitHub 登录启动失败')
  } finally {
    signingIn.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <div class="login-decoration decoration-one" />
    <div class="login-decoration decoration-two" />
    <div class="login-card">
      <div class="login-brand-mark">L</div>
      <div class="eyebrow"><Sparkles :size="13" /> PERSONAL DIGITAL WORKSPACE</div>
      <h1>把生活，整理得更清晰。</h1>
      <p class="login-description">记录每一天，管理重要资源，整理知识与收支。</p>

      <div v-if="!authStore.isConfigured" class="setup-notice">
        <strong>还差最后一步云端配置</strong>
        <p>请在项目根目录创建 <code>.env.local</code>，填写 Supabase URL 和 Publishable Key，再重启开发服务器。</p>
      </div>

      <el-button
        type="primary"
        size="large"
        class="github-login-button"
        :loading="signingIn"
        :disabled="!authStore.isConfigured"
        @click="signIn"
      >
        <Github :size="18" />
        <span>使用 GitHub 账号登录</span>
      </el-button>

      <button v-if="!authStore.isConfigured" class="preview-link" @click="router.push('/dashboard')">
        尚未配置时，先预览网站界面
      </button>

      <div class="login-security-note">
        <ShieldCheck :size="15" />
        <span>账号认证由 Supabase Auth 处理，个人数据不会存入公开 GitHub 仓库。</span>
      </div>
    </div>
    <div class="login-footer">LIFEHUB · YOUR SPACE, YOUR PACE</div>
  </div>
</template>
