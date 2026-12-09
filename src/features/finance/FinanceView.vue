<script setup lang="ts">
import FeaturePlaceholder from '@/components/common/FeaturePlaceholder.vue'
import { Wallet } from 'lucide-vue-next'
</script>

<template>
  <FeaturePlaceholder
    title="记账管理"
    subtitle="SIMPLE FINANCE"
    description="记录日常收入与支出，按分类查看月度收支。金额将以最小货币单位整数存储，避免浮点精度问题。"
    :icon="Wallet"
    phase="第三阶段"
  />
</template>
