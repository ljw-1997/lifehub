<script setup lang="ts">
import FeaturePlaceholder from '@/components/common/FeaturePlaceholder.vue'
import { BookOpen } from 'lucide-vue-next'
</script>

<template>
  <FeaturePlaceholder
    title="知识总结"
    subtitle="KNOWLEDGE BASE"
    description="沉淀读书笔记、学习总结与个人知识。后续将加入 Markdown 编辑器、标签、分类和全文搜索。"
    :icon="BookOpen"
    phase="第三阶段"
  />
</template>
