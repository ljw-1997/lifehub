<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  BookOpen,
  FileText,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from 'lucide-vue-next'
import KnowledgeEditor from './KnowledgeEditor.vue'
import { useAuthStore } from '@/stores/auth.store'
import { isSupabaseConfigured } from '@/services/supabase/client'
import {
  listKnowledgeNotes,
  saveKnowledgeNote,
  softDeleteKnowledgeNote,
  type KnowledgeListResult,
} from '@/services/repositories/knowledge.repository'
import type { LocalKnowledgeNote, TiptapDocument, TiptapNode } from '@/types/database'

const authStore = useAuthStore()
const notes = ref<LocalKnowledgeNote[]>([])
const searchText = ref('')
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const cloudSource = ref<'cloud' | 'local'>('local')
const loadWarning = ref('')
const formId = ref<string | undefined>()
const formTitle = ref('')
const formTags = ref('')
const formFavorite = ref(false)
const formPinned = ref(false)
const editorDocument = ref<TiptapDocument>(createEmptyDocument())
const userId = computed(() => authStore.user?.id ?? 'local-preview')
const cloudEnabled = computed(() => authStore.isAuthenticated && isSupabaseConfigured)

const filteredNotes = computed(() => {
  const keyword = searchText.value.trim().toLocaleLowerCase()
  if (!keyword) return notes.value
  return notes.value.filter((note) => {
    const searchable = [note.title, note.contentText ?? note.content, ...note.tags]
      .join(' ')
      .toLocaleLowerCase()
    return searchable.includes(keyword)
  })
})

onMounted(() => {
  void refreshNotes()
})

async function refreshNotes(): Promise<void> {
  loading.value = true
  try {
    const result: KnowledgeListResult = await listKnowledgeNotes(userId.value, cloudEnabled.value)
    notes.value = result.notes
    cloudSource.value = result.source
    loadWarning.value = result.warning ?? ''
    if (result.warning) ElMessage.warning(result.warning)
  } catch (error) {
    ElMessage.error(errorMessage(error, '读取知识笔记失败。'))
  } finally {
    loading.value = false
  }
}

function createNote(): void {
  formId.value = undefined
  formTitle.value = ''
  formTags.value = ''
  formFavorite.value = false
  formPinned.value = false
  editorDocument.value = createEmptyDocument()
  dialogVisible.value = true
}

function editNote(note: LocalKnowledgeNote): void {
  formId.value = note.id
  formTitle.value = note.title
  formTags.value = note.tags.join('，')
  formFavorite.value = Boolean(note.isFavorite)
  formPinned.value = Boolean(note.isPinned)
  editorDocument.value = note.contentJson ?? legacyTextToDocument(note.contentText ?? note.content)
  dialogVisible.value = true
}

async function saveNote(): Promise<void> {
  const title = formTitle.value.trim()
  if (!title) {
    ElMessage.warning('请先填写笔记标题。')
    return
  }

  saving.value = true
  try {
    const result = await saveKnowledgeNote(
      userId.value,
      {
        id: formId.value,
        title,
        contentJson: editorDocument.value,
        contentText: extractPlainText(editorDocument.value),
        tags: formTags.value.split(/[，,]/),
        isFavorite: formFavorite.value,
        isPinned: formPinned.value,
      },
      cloudEnabled.value,
    )

    const existingIndex = notes.value.findIndex((note) => note.id === result.note.id)
    if (existingIndex >= 0) notes.value.splice(existingIndex, 1, result.note)
    else notes.value.unshift(result.note)
    dialogVisible.value = false

    if (result.synced) {
      cloudSource.value = 'cloud'
      if (result.warning) ElMessage.warning(result.warning)
      else ElMessage.success('笔记已保存并同步到云端。')
    } else {
      ElMessage.warning(result.warning ?? '笔记已保存在当前设备；云端同步功能将在后续阶段完善。')
    }
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存笔记失败。'))
  } finally {
    saving.value = false
  }
}

async function deleteNote(note: LocalKnowledgeNote): Promise<void> {
  try {
    await ElMessageBox.confirm(
      `确定删除「${note.title || '未命名笔记'}」吗？此操作会先标记删除，不会立即清除云端历史数据。`,
      '删除笔记',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
    const result = await softDeleteKnowledgeNote(userId.value, note.id, cloudEnabled.value)
    notes.value = notes.value.filter((item) => item.id !== note.id)
    if (result.synced) {
      if (result.warning) ElMessage.warning(result.warning)
      else ElMessage.success('笔记已删除。')
    } else {
      ElMessage.warning(result.warning ?? '已在本机标记删除；云端删除尚未确认。')
    }
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error(errorMessage(error, '删除笔记失败。'))
    }
  }
}

function toggleFavorite(note: LocalKnowledgeNote): void {
  editNote({ ...note, isFavorite: !note.isFavorite })
}

function formatUpdatedAt(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '时间未知'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(date)
}

function createEmptyDocument(): TiptapDocument {
  return { type: 'doc', content: [{ type: 'paragraph' }] }
}

function legacyTextToDocument(text: string): TiptapDocument {
  const paragraphs = text.split(/\r?\n/).map((line) => ({
    type: 'paragraph',
    ...(line ? { content: [{ type: 'text', text: line }] } : {}),
  }))
  return { type: 'doc', content: paragraphs.length ? paragraphs : [{ type: 'paragraph' }] }
}

function extractPlainText(document: TiptapDocument): string {
  const visit = (node: TiptapNode): string => {
    if (typeof node.text === 'string') return node.text
    return (node.content ?? []).map(visit).filter(Boolean).join(node.type === 'paragraph' ? '' : ' ')
  }
  return (document.content ?? []).map(visit).filter(Boolean).join('\n').trim()
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
</script>

<template>
  <div class="knowledge-page">
    <div class="page-heading knowledge-heading">
      <div>
        <div class="section-eyebrow">KNOWLEDGE BASE</div>
        <h1>知识总结</h1>
        <p>把学习、阅读和经验沉淀为可检索的个人知识。</p>
      </div>
      <el-button type="primary" :icon="Plus" @click="createNote">新建笔记</el-button>
    </div>

    <div class="knowledge-status-row">
      <div class="knowledge-status-copy">
        <span class="status-dot" :class="cloudSource === 'cloud' ? 'is-cloud' : 'is-local'" />
        <span>{{ cloudSource === 'cloud' ? '正在使用云端数据' : '当前显示本机缓存' }}</span>
        <span v-if="cloudEnabled && cloudSource === 'local'" class="status-hint">云端暂不可用或迁移尚未完成</span>
        <span v-else-if="!cloudEnabled" class="status-hint">预览 / 本地模式</span>
      </div>
      <el-button text :icon="RefreshCw" :loading="loading" @click="refreshNotes">刷新</el-button>
    </div>

    <el-alert
      v-if="loadWarning"
      type="warning"
      :closable="false"
      show-icon
      class="knowledge-alert"
      title="云端读取未成功"
      :description="loadWarning"
    />
    <el-alert
      v-else-if="cloudEnabled"
      type="info"
      :closable="false"
      show-icon
      class="knowledge-alert"
      title="本阶段同步范围"
      description="笔记支持本地缓存和在线云端读写。断网时的本机草稿会保留，但自动补传、多设备冲突处理将在后续同步阶段实现。"
    />

    <div class="knowledge-toolbar">
      <el-input v-model="searchText" :prefix-icon="Search" clearable placeholder="搜索标题、正文或标签" />
      <div class="knowledge-count"><BookOpen :size="15" /> {{ filteredNotes.length }} 篇笔记</div>
    </div>

    <div v-if="loading && !notes.length" class="knowledge-loading">正在读取笔记…</div>
    <div v-else-if="filteredNotes.length" class="knowledge-grid">
      <article v-for="note in filteredNotes" :key="note.id" class="knowledge-card">
        <div class="knowledge-card-top">
          <div class="knowledge-card-icon"><FileText :size="18" /></div>
          <div class="knowledge-card-actions">
            <el-tooltip :content="note.isFavorite ? '编辑收藏状态' : '编辑并收藏'">
              <el-button text circle :type="note.isFavorite ? 'warning' : 'default'" aria-label="收藏笔记" @click="toggleFavorite(note)">
                <Star :size="16" />
              </el-button>
            </el-tooltip>
            <el-button text circle type="danger" aria-label="删除笔记" @click="deleteNote(note)">
              <Trash2 :size="16" />
            </el-button>
          </div>
        </div>
        <button class="knowledge-card-main" @click="editNote(note)">
          <h3>{{ note.title || '未命名笔记' }}</h3>
          <p>{{ note.contentText || note.content || '暂无正文内容' }}</p>
        </button>
        <div class="knowledge-card-tags">
          <el-tag v-if="note.isPinned" size="small" effect="plain" type="warning"><Pin :size="11" />置顶</el-tag>
          <el-tag v-for="tag in note.tags.slice(0, 3)" :key="tag" size="small" effect="plain">{{ tag }}</el-tag>
        </div>
        <div class="knowledge-card-footer">
          <span>{{ formatUpdatedAt(note.updatedAt) }}</span>
          <span :class="note.syncStatus === 'synced' ? 'note-synced' : 'note-local'">
            {{ note.syncStatus === 'synced' ? '云端已同步' : '本机暂存' }}
          </span>
        </div>
      </article>
    </div>
    <div v-else class="knowledge-empty">
      <div class="knowledge-empty-icon"><BookOpen :size="28" /></div>
      <h3>{{ searchText ? '没有找到匹配的笔记' : '从第一篇知识笔记开始' }}</h3>
      <p>{{ searchText ? '换一个关键词试试看。' : '记录读书心得、学习笔记、工作经验和灵感。' }}</p>
      <el-button v-if="!searchText" type="primary" plain :icon="Plus" @click="createNote">创建第一篇笔记</el-button>
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="formId ? '编辑笔记' : '新建笔记'"
      width="min(920px, 94vw)"
      top="4vh"
      destroy-on-close
      class="knowledge-dialog"
    >
      <div class="knowledge-form">
        <el-input v-model="formTitle" maxlength="200" show-word-limit placeholder="输入笔记标题" class="knowledge-title-input" />
        <el-input v-model="formTags" placeholder="标签，用中文逗号或英文逗号分隔" />
        <div class="knowledge-form-flags">
          <el-checkbox v-model="formFavorite">收藏</el-checkbox>
          <el-checkbox v-model="formPinned">置顶</el-checkbox>
        </div>
        <KnowledgeEditor v-model="editorDocument" />
        <div class="knowledge-editor-footnote">支持标题、段落、粗体、斜体、下划线、列表、引用和代码块。正文以 Tiptap JSON 结构保存。</div>
      </div>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveNote">保存笔记</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.knowledge-page { display: flex; flex-direction: column; gap: 18px; }
.knowledge-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.knowledge-status-row { display: flex; align-items: center; justify-content: space-between; min-height: 40px; padding: 0 12px; border: 1px solid var(--color-line); border-radius: 10px; background: #fff; }
.knowledge-status-copy { display: flex; align-items: center; gap: 8px; color: #576478; font-size: 12px; }
.status-dot { width: 7px; height: 7px; border-radius: 50%; }
.status-dot.is-cloud { background: #27a47d; box-shadow: 0 0 0 3px #e7f6f0; }
.status-dot.is-local { background: #d49a37; box-shadow: 0 0 0 3px #fbf2e4; }
.status-hint { color: #98a2b2; }
.knowledge-alert { margin-top: -4px; }
.knowledge-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.knowledge-toolbar :deep(.el-input) { max-width: 380px; }
.knowledge-count { display: flex; align-items: center; gap: 6px; color: var(--color-muted); font-size: 12px; white-space: nowrap; }
.knowledge-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.knowledge-card { min-width: 0; display: flex; flex-direction: column; padding: 17px; border: 1px solid var(--color-line); border-radius: 14px; background: #fff; box-shadow: var(--shadow-card); transition: border-color .15s ease, transform .15s ease; }
.knowledge-card:hover { border-color: #cbd7ea; transform: translateY(-1px); }
.knowledge-card-top { display: flex; align-items: center; justify-content: space-between; }
.knowledge-card-icon { display: grid; width: 34px; height: 34px; place-items: center; border-radius: 10px; background: var(--color-primary-soft); color: var(--color-primary); }
.knowledge-card-actions { display: flex; gap: 0; }
.knowledge-card-main { display: block; width: 100%; min-height: 104px; margin: 10px 0; padding: 0; border: 0; background: transparent; text-align: left; cursor: pointer; }
.knowledge-card-main h3 { margin: 0 0 8px; color: var(--color-text); font-size: 15px; font-weight: 650; }
.knowledge-card-main p { display: -webkit-box; min-height: 40px; margin: 0; overflow: hidden; color: #778397; font-size: 12px; line-height: 1.7; -webkit-line-clamp: 3; -webkit-box-orient: vertical; white-space: pre-wrap; overflow-wrap: anywhere; }
.knowledge-card-tags { display: flex; flex-wrap: wrap; gap: 5px; min-height: 25px; }
.knowledge-card-tags :deep(.el-tag) { display: inline-flex; align-items: center; gap: 3px; }
.knowledge-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 13px; padding-top: 11px; border-top: 1px solid #f0f2f6; color: #9aa4b2; font-size: 11px; }
.note-synced { color: #288969; }
.note-local { color: #b9822d; }
.knowledge-empty, .knowledge-loading { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 300px; padding: 30px; border: 1px dashed #dce2eb; border-radius: 14px; background: rgba(255,255,255,.6); text-align: center; }
.knowledge-empty-icon { display: grid; width: 58px; height: 58px; place-items: center; border-radius: 18px; background: var(--color-primary-soft); color: var(--color-primary); }
.knowledge-empty h3 { margin: 16px 0 5px; color: var(--color-text); font-size: 16px; }
.knowledge-empty p { margin: 0 0 18px; color: var(--color-muted); font-size: 13px; }
.knowledge-form { display: flex; flex-direction: column; gap: 14px; }
.knowledge-title-input :deep(input) { height: 44px; font-size: 18px; font-weight: 600; }
.knowledge-form-flags { display: flex; gap: 18px; }
.knowledge-editor-footnote { color: #98a2b2; font-size: 11px; line-height: 1.5; }
@media (max-width: 1050px) { .knowledge-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) {
  .knowledge-page { gap: 14px; }
  .knowledge-heading { align-items: flex-start; }
  .knowledge-heading :deep(.el-button) { flex: 0 0 auto; }
  .knowledge-grid { grid-template-columns: 1fr; gap: 11px; }
  .knowledge-toolbar :deep(.el-input) { max-width: none; }
  .knowledge-status-copy { flex-wrap: wrap; }
  .status-hint { display: none; }
}
</style>
