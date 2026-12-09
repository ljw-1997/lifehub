<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen, CalendarDays, Folder, Wallet, ArrowUpRight, Sparkles, ShieldCheck } from 'lucide-vue-next'
import { isSupabaseConfigured } from '@/services/supabase/client'

const today = computed(() => new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
}).format(new Date()))

const modules = [
  { title: '每日记录', description: '记录灵感、心情与生活片段', to: '/daily', icon: CalendarDays, accent: 'blue', label: 'DAILY JOURNAL' },
  { title: '资源管理', description: '收藏网址、文件与常用资料', to: '/resources', icon: Folder, accent: 'violet', label: 'RESOURCE LIBRARY' },
  { title: '记账管理', description: '记录日常收入与支出', to: '/finance', icon: Wallet, accent: 'green', label: 'SIMPLE FINANCE' },
  { title: '知识总结', description: '沉淀笔记、想法与学习成果', to: '/knowledge', icon: BookOpen, accent: 'orange', label: 'KNOWLEDGE BASE' },
]
</script>

<template>
  <div class="dashboard-page">
    <section class="welcome-section">
      <div>
        <div class="eyebrow"><Sparkles :size="13" /> YOUR PERSONAL WORKSPACE</div>
        <h1>把重要的事情，<span>慢慢整理好。</span></h1>
        <p class="welcome-date">{{ today }}</p>
      </div>
      <div class="welcome-orb"><div class="orb-inner">L</div></div>
    </section>

    <el-alert
      v-if="!isSupabaseConfigured"
      title="云端尚未配置：当前为界面预览模式"
      description="完成 Supabase 环境变量配置后，即可启用 GitHub 登录。未登录时使用本机预览数据；登录后可将业务数据保存到云端。"
      type="warning"
      :closable="false"
      show-icon
      class="configuration-alert"
    />

    <section class="section-block">
      <div class="section-heading">
        <div>
          <div class="section-eyebrow">YOUR TOOLS</div>
          <h2>功能入口</h2>
        </div>
        <span class="section-helper">为日常建立一个有序的空间</span>
      </div>
      <div class="module-grid">
        <RouterLink v-for="module in modules" :key="module.to" :to="module.to" class="module-card">
          <div class="module-card-top">
            <div class="module-icon" :class="`accent-${module.accent}`">
              <component :is="module.icon" :size="21" :stroke-width="1.8" />
            </div>
            <ArrowUpRight :size="17" class="module-arrow" />
          </div>
          <div class="module-label">{{ module.label }}</div>
          <h3>{{ module.title }}</h3>
          <p>{{ module.description }}</p>
        </RouterLink>
      </div>
    </section>

    <section class="bottom-grid">
      <div class="panel-card progress-panel">
        <div class="panel-title-row">
          <div>
            <div class="section-eyebrow">PROJECT STATUS</div>
            <h2>平台建设进度</h2>
          </div>
          <span class="status-chip"><span class="status-dot" /> 第三阶段</span>
        </div>
        <div class="progress-item">
          <div class="progress-copy"><span>基础框架与页面布局</span><strong>已完成</strong></div>
          <div class="progress-track"><span style="width: 100%" /></div>
        </div>
        <div class="progress-item">
          <div class="progress-copy"><span>数据库、权限与知识库</span><strong>已交付</strong></div>
          <div class="progress-track"><span style="width: 100%" /></div>
        </div>
        <div class="progress-item">
          <div class="progress-copy"><span>日记、资源与记账 CRUD</span><strong>第三阶段</strong></div>
          <div class="progress-track"><span style="width: 72%" /></div>
        </div>
      </div>

      <div class="panel-card note-panel">
        <div class="note-icon"><ShieldCheck :size="21" /></div>
        <div class="section-eyebrow">BUILT FOR YOUR DATA</div>
        <h2>数据，始终由你掌控。</h2>
        <p>LifeHub 将云端数据与本地缓存分离，并以用户身份隔离数据访问。备份与恢复功能将在后续阶段加入。</p>
        <RouterLink to="/settings" class="text-link">查看系统设置 <ArrowUpRight :size="15" /></RouterLink>
      </div>
    </section>
    <div class="dashboard-footnote">LIFEHUB · A LITTLE ORDER, EVERY DAY.</div>
  </div>
</template>
