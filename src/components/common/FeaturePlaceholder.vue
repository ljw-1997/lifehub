<script setup lang="ts">
import type { Component } from 'vue'
import { LockKeyhole, Sparkles } from 'lucide-vue-next'

defineProps<{
  title: string
  subtitle: string
  description: string
  icon: Component
  phase: string
}>()
</script>

<template>
  <div class="feature-page">
    <div class="page-heading">
      <div class="section-eyebrow">{{ subtitle }}</div>
      <h1>{{ title }}</h1>
      <p>{{ description }}</p>
    </div>
    <div class="feature-empty-card">
      <div class="feature-empty-icon"><component :is="icon" :size="28" /></div>
      <div class="feature-phase"><Sparkles :size="13" /> {{ phase }}计划开发</div>
      <h2>这个空间正在准备中</h2>
      <p>第一阶段先完成基础框架、登录和部署。业务表结构、数据操作和离线同步将在后续阶段逐步接入。</p>
      <div class="feature-lock-note"><LockKeyhole :size="15" /> 当前没有写入任何业务数据</div>
      <RouterLink to="/dashboard" class="text-link">返回首页</RouterLink>
    </div>
  </div>
</template>
