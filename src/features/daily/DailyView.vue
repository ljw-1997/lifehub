<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CalendarDays, Clock3, Pencil, Plus, Search, Smile, Trash2 } from 'lucide-vue-next'
import { useBusinessContext } from '@/composables/useBusinessContext'
import { deleteDailyEntry, listDailyEntries, saveDailyEntry } from '@/services/business/business.service'
import type { LocalDailyRecord } from '@/types/database'

const { userId, cloudEnabled, mode } = useBusinessContext()
const records = ref<LocalDailyRecord[]>([])
const loading = ref(false)
const saving = ref(false)
const keyword = ref('')
const dateFilter = ref('')
const dialogVisible = ref(false)
const editingId = ref<string | undefined>()
const form = reactive({ recordDate: todayLocal(), title: '', content: '', mood: '', tags: '' })

const filteredRecords = computed(() => {
  const search = keyword.value.trim().toLocaleLowerCase()
  return records.value.filter((item) => {
    const matchesSearch = !search || [item.title, item.content, item.mood ?? '', ...item.tags]
      .join(' ').toLocaleLowerCase().includes(search)
    const matchesDate = !dateFilter.value || item.recordDate === dateFilter.value
    return matchesSearch && matchesDate
  })
})

const groupedRecords = computed(() => {
  const groups = new Map<string, LocalDailyRecord[]>()
  for (const record of filteredRecords.value) {
    const existing = groups.get(record.recordDate) ?? []
    existing.push(record)
    groups.set(record.recordDate, existing)
  }
  return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a))
})

onMounted(() => { void refresh() })

async function refresh(): Promise<void> {
  loading.value = true
  try {
    records.value = await listDailyEntries(userId.value, mode.value)
  } catch (error) {
    ElMessage.error(errorMessage(error, '读取每日记录失败。'))
  } finally {
    loading.value = false
  }
}

function resetForm(): void {
  editingId.value = undefined
  form.recordDate = todayLocal()
  form.title = ''
  form.content = ''
  form.mood = ''
  form.tags = ''
}

function createRecord(): void {
  resetForm()
  dialogVisible.value = true
}

function editRecord(record: LocalDailyRecord): void {
  editingId.value = record.id
  form.recordDate = record.recordDate
  form.title = record.title
  form.content = record.content
  form.mood = record.mood ?? ''
  form.tags = record.tags.join('，')
  dialogVisible.value = true
}

async function submitRecord(): Promise<void> {
  if (!form.title.trim() && !form.content.trim()) {
    ElMessage.warning('标题和正文至少填写一项。')
    return
  }
  saving.value = true
  try {
    const saved = await saveDailyEntry(userId.value, {
      id: editingId.value,
      recordDate: form.recordDate,
      title: form.title,
      content: form.content,
      mood: form.mood,
      tags: form.tags.split(/[，,]/),
    }, mode.value)
    const index = records.value.findIndex((item) => item.id === saved.id)
    if (index >= 0) records.value.splice(index, 1, saved)
    else records.value.unshift(saved)
    records.value.sort((a, b) => b.recordDate.localeCompare(a.recordDate) || b.updatedAt.localeCompare(a.updatedAt))
    dialogVisible.value = false
    ElMessage.success(cloudEnabled.value ? '每日记录已保存到云端。' : '记录已保存在当前设备。')
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存每日记录失败。'))
  } finally {
    saving.value = false
  }
}

async function removeRecord(record: LocalDailyRecord): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除「${record.title || '未命名记录'}」吗？`, '删除记录', {
      type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消',
    })
    await deleteDailyEntry(userId.value, record.id, mode.value)
    records.value = records.value.filter((item) => item.id !== record.id)
    ElMessage.success('记录已删除。')
  } catch (error) {
    if (!isCancel(error)) ElMessage.error(errorMessage(error, '删除每日记录失败。'))
  }
}

function formatRecordDate(value: string): string {
  const [year, month, day] = value.split('-')
  return `${year}年${month}月${day}日`
}

function todayLocal(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

function isCancel(error: unknown): boolean {
  return error === 'cancel' || error === 'close'
}
</script>

<template>
  <div class="business-page daily-page">
    <div class="page-heading business-heading">
      <div>
        <div class="section-eyebrow">DAILY JOURNAL</div>
        <h1>每日记录</h1>
        <p>把每天的想法、经历与心情整理下来。</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="createRecord">新增记录</el-button>
    </div>

    <el-alert
      v-if="!cloudEnabled"
      type="info"
      :closable="false"
      show-icon
      title="本机预览模式"
      description="当前记录保存在此浏览器的 IndexedDB 中。登录并完成云端配置后，记录才会写入 Supabase。"
      class="mode-alert"
    />

    <div class="business-toolbar">
      <el-input v-model="keyword" clearable :prefix-icon="Search" placeholder="搜索标题、正文、心情或标签" />
      <el-date-picker v-model="dateFilter" type="date" value-format="YYYY-MM-DD" clearable placeholder="按日期筛选" />
      <div class="toolbar-count"><CalendarDays :size="15" /> {{ filteredRecords.length }} 条记录</div>
    </div>

    <div v-if="loading && !records.length" class="business-loading">正在读取记录…</div>
    <el-empty v-else-if="!filteredRecords.length" description="还没有每日记录" :image-size="92">
      <el-button type="primary" plain @click="createRecord">写下第一条记录</el-button>
    </el-empty>

    <div v-else class="daily-timeline">
      <section v-for="[date, items] in groupedRecords" :key="date" class="daily-day-group">
        <div class="daily-date-heading">
          <div class="daily-date-marker"><CalendarDays :size="16" /></div>
          <div>
            <h2>{{ formatRecordDate(date) }}</h2>
            <span>{{ items.length }} 条记录</span>
          </div>
        </div>
        <article v-for="record in items" :key="record.id" class="daily-record-card">
          <div class="daily-record-main">
            <div class="daily-record-topline">
              <span v-if="record.mood" class="daily-mood"><Smile :size="14" /> {{ record.mood }}</span>
              <span class="daily-updated"><Clock3 :size="12" /> {{ new Date(record.updatedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) }}</span>
            </div>
            <h3>{{ record.title || '未命名记录' }}</h3>
            <p class="daily-record-content">{{ record.content || '（没有填写正文）' }}</p>
            <div v-if="record.tags.length" class="business-tags">
              <el-tag v-for="tag in record.tags" :key="tag" size="small" effect="plain">{{ tag }}</el-tag>
            </div>
          </div>
          <div class="record-actions">
            <el-button text circle aria-label="编辑记录" @click="editRecord(record)"><Pencil :size="16" /></el-button>
            <el-button text circle type="danger" aria-label="删除记录" @click="removeRecord(record)"><Trash2 :size="16" /></el-button>
          </div>
        </article>
      </section>
    </div>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑每日记录' : '新增每日记录'" width="min(680px, 94vw)" destroy-on-close>
      <el-form label-position="top" @submit.prevent="submitRecord">
        <div class="form-two-columns">
          <el-form-item label="记录日期" required>
            <el-date-picker v-model="form.recordDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
          </el-form-item>
          <el-form-item label="今日心情">
            <el-select v-model="form.mood" clearable placeholder="选择心情" style="width: 100%">
              <el-option v-for="mood in ['开心', '平静', '专注', '疲惫', '焦虑', '感恩', '期待']" :key="mood" :label="mood" :value="mood" />
            </el-select>
          </el-form-item>
        </div>
        <el-form-item label="标题">
          <el-input v-model="form.title" maxlength="200" show-word-limit placeholder="今天最值得记住的事情…" />
        </el-form-item>
        <el-form-item label="正文">
          <el-input v-model="form.content" type="textarea" :rows="8" maxlength="20000" show-word-limit resize="vertical" placeholder="写下今天的经历、想法或复盘…" />
        </el-form-item>
        <el-form-item label="标签">
          <el-input v-model="form.tags" placeholder="多个标签使用逗号分隔，例如：工作，阅读，生活" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitRecord">保存记录</el-button>
      </template>
    </el-dialog>
  </div>
</template>
