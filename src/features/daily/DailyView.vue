<script setup lang="ts">
import FeaturePlaceholder from '@/components/common/FeaturePlaceholder.vue'
import { CalendarDays } from 'lucide-vue-next'
</script>

<template>
  <FeaturePlaceholder
    title="每日记录"
    subtitle="DAILY JOURNAL"
    description="记录日常、心情与灵感。后续将加入日历视图、富文本编辑、图片附件和标签检索。"
    :icon="CalendarDays"
    phase="第三阶段"
  />
</template>
