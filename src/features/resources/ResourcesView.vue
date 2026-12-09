<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ExternalLink, Folder, Heart, Link2, Pencil, Plus, Search, Tags, Trash2 } from 'lucide-vue-next'
import { useBusinessContext } from '@/composables/useBusinessContext'
import {
  deleteResourceEntry,
  listResourceCategories,
  listResourceEntries,
  saveResourceCategory,
  saveResourceEntry,
} from '@/services/business/business.service'
import type { LocalResource, LocalResourceCategory } from '@/types/database'

const { userId, cloudEnabled, mode } = useBusinessContext()
const resources = ref<LocalResource[]>([])
const categories = ref<LocalResourceCategory[]>([])
const loading = ref(false)
const saving = ref(false)
const keyword = ref('')
const categoryFilter = ref('all')
const favoritesOnly = ref(false)
const dialogVisible = ref(false)
const editingId = ref<string | undefined>()
const form = reactive({ title: '', url: '', description: '', categoryId: '', tags: '', favorite: false })

const filteredResources = computed(() => {
  const search = keyword.value.trim().toLocaleLowerCase()
  return resources.value.filter((item) => {
    const matchesSearch = !search || [item.title, item.url ?? '', item.description ?? '', ...item.tags]
      .join(' ').toLocaleLowerCase().includes(search)
    const matchesCategory = categoryFilter.value === 'all' || item.categoryId === categoryFilter.value
    const matchesFavorite = !favoritesOnly.value || item.favorite
    return matchesSearch && matchesCategory && matchesFavorite
  })
})

const categoryName = computed(() => new Map(categories.value.map((category) => [category.id, category.name])))

onMounted(() => { void refresh() })

async function refresh(): Promise<void> {
  loading.value = true
  try {
    const [categoryRows, resourceRows] = await Promise.all([
      listResourceCategories(userId.value, mode.value),
      listResourceEntries(userId.value, mode.value),
    ])
    categories.value = categoryRows
    resources.value = resourceRows
  } catch (error) {
    ElMessage.error(errorMessage(error, '读取数字资源失败。'))
  } finally {
    loading.value = false
  }
}

function resetForm(): void {
  editingId.value = undefined
  form.title = ''
  form.url = ''
  form.description = ''
  form.categoryId = ''
  form.tags = ''
  form.favorite = false
}

function createResource(): void {
  resetForm()
  dialogVisible.value = true
}

function editResource(resource: LocalResource): void {
  editingId.value = resource.id
  form.title = resource.title
  form.url = resource.url ?? ''
  form.description = resource.description ?? ''
  form.categoryId = resource.categoryId ?? ''
  form.tags = resource.tags.join('，')
  form.favorite = resource.favorite
  dialogVisible.value = true
}

async function submitResource(): Promise<void> {
  if (!form.title.trim()) {
    ElMessage.warning('请填写资源名称。')
    return
  }
  saving.value = true
  try {
    const saved = await saveResourceEntry(userId.value, {
      id: editingId.value,
      title: form.title,
      url: form.url,
      description: form.description,
      categoryId: form.categoryId || null,
      tags: form.tags.split(/[，,]/),
      favorite: form.favorite,
    }, mode.value)
    const index = resources.value.findIndex((item) => item.id === saved.id)
    if (index >= 0) resources.value.splice(index, 1, saved)
    else resources.value.unshift(saved)
    resources.value.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    dialogVisible.value = false
    ElMessage.success(cloudEnabled.value ? '资源已保存到云端。' : '资源已保存在当前设备。')
  } catch (error) {
    ElMessage.error(errorMessage(error, '保存资源失败。'))
  } finally {
    saving.value = false
  }
}

async function toggleFavorite(resource: LocalResource): Promise<void> {
  try {
    const saved = await saveResourceEntry(userId.value, {
      id: resource.id, title: resource.title, url: resource.url ?? '',
      description: resource.description ?? '', categoryId: resource.categoryId ?? null,
      tags: resource.tags, favorite: !resource.favorite,
    }, mode.value)
    const index = resources.value.findIndex((item) => item.id === saved.id)
    if (index >= 0) resources.value.splice(index, 1, saved)
    ElMessage.success(saved.favorite ? '已加入收藏。' : '已取消收藏。')
  } catch (error) {
    ElMessage.error(errorMessage(error, '更新收藏状态失败。'))
  }
}

async function removeResource(resource: LocalResource): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定删除「${resource.title}」吗？`, '删除资源', {
      type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消',
    })
    await deleteResourceEntry(userId.value, resource.id, mode.value)
    resources.value = resources.value.filter((item) => item.id !== resource.id)
    ElMessage.success('资源已删除。')
  } catch (error) {
    if (!isCancel(error)) ElMessage.error(errorMessage(error, '删除资源失败。'))
  }
}

async function createCategory(): Promise<void> {
  try {
    const { value } = await ElMessageBox.prompt('请输入资源分类名称。', '新增分类', {
      confirmButtonText: '创建', cancelButtonText: '取消', inputPlaceholder: '例如：开发工具',
      inputValidator: (input: string) => input.trim().length > 0 && input.trim().length <= 80,
      inputErrorMessage: '分类名称不能为空且不能超过 80 个字符。',
    })
    const created = await saveResourceCategory(userId.value, value, mode.value)
    categories.value.push(created)
    categories.value.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    ElMessage.success('分类已创建。')
  } catch (error) {
    if (!isCancel(error)) ElMessage.error(errorMessage(error, '创建分类失败。'))
  }
}

function safeExternalUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : undefined
  } catch {
    return undefined
  }
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
function isCancel(error: unknown): boolean { return error === 'cancel' || error === 'close' }
</script>

<template>
  <div class="business-page resources-page">
    <div class="page-heading business-heading">
      <div>
        <div class="section-eyebrow">DIGITAL RESOURCE LIBRARY</div>
        <h1>资源管理</h1>
        <p>集中收藏常用网址、软件、在线服务和数字资料。</p>
      </div>
      <div class="heading-actions">
        <el-button plain @click="createCategory"><Folder :size="15" /> 新增分类</el-button>
        <el-button type="primary" :icon="Plus" @click="createResource">新增资源</el-button>
      </div>
    </div>

    <el-alert
      v-if="!cloudEnabled"
      type="info"
      :closable="false"
      show-icon
      title="本机预览模式"
      description="资源及分类保存在当前浏览器。登录并完成 Supabase 配置后，数据才会写入云端。"
      class="mode-alert"
    />

    <div class="resource-summary-row">
      <div class="resource-summary-card">
        <div class="resource-summary-icon"><Folder :size="18" /></div>
        <div><strong>{{ resources.length }}</strong><span>全部资源</span></div>
      </div>
      <div class="resource-summary-card">
        <div class="resource-summary-icon is-favorite"><Heart :size="18" /></div>
        <div><strong>{{ resources.filter((item) => item.favorite).length }}</strong><span>已收藏</span></div>
      </div>
      <div class="resource-summary-card">
        <div class="resource-summary-icon is-category"><Tags :size="18" /></div>
        <div><strong>{{ categories.length }}</strong><span>资源分类</span></div>
      </div>
    </div>

    <div class="business-toolbar resource-toolbar">
      <el-input v-model="keyword" clearable :prefix-icon="Search" placeholder="搜索名称、网址、描述或标签" />
      <el-select v-model="categoryFilter" style="width: 190px">
        <el-option label="全部分类" value="all" />
        <el-option v-for="category in categories" :key="category.id" :label="category.name" :value="category.id" />
      </el-select>
      <el-checkbox v-model="favoritesOnly">只看收藏</el-checkbox>
      <div class="toolbar-count">{{ filteredResources.length }} 项</div>
    </div>

    <div v-if="loading && !resources.length" class="business-loading">正在读取资源…</div>
    <el-empty v-else-if="!filteredResources.length" description="还没有符合条件的资源" :image-size="92">
      <el-button type="primary" plain @click="createResource">添加第一项资源</el-button>
    </el-empty>
    <div v-else class="resource-grid">
      <article v-for="resource in filteredResources" :key="resource.id" class="resource-card">
        <div class="resource-card-top">
          <div class="resource-card-icon"><Link2 :size="19" /></div>
          <div class="resource-card-actions">
            <el-button text circle :type="resource.favorite ? 'warning' : 'default'" aria-label="编辑收藏状态" @click="toggleFavorite(resource)"><Heart :size="16" /></el-button>
            <el-button text circle aria-label="编辑资源" @click="editResource(resource)"><Pencil :size="16" /></el-button>
            <el-button text circle type="danger" aria-label="删除资源" @click="removeResource(resource)"><Trash2 :size="16" /></el-button>
          </div>
        </div>
        <div class="resource-card-heading">
          <h3>{{ resource.title }}</h3>
          <el-tag v-if="resource.categoryId && categoryName.has(resource.categoryId)" size="small" effect="plain">
            {{ categoryName.get(resource.categoryId) }}
          </el-tag>
        </div>
        <p class="resource-description">{{ resource.description || '暂无描述' }}</p>
        <div v-if="resource.tags.length" class="business-tags resource-tags">
          <el-tag v-for="tag in resource.tags" :key="tag" size="small" effect="plain" type="info">{{ tag }}</el-tag>
        </div>
        <div class="resource-card-footer">
          <span class="resource-url" :title="resource.url || '未设置链接'">{{ resource.url || '未设置链接' }}</span>
          <a v-if="safeExternalUrl(resource.url)" :href="safeExternalUrl(resource.url)" target="_blank" rel="noopener noreferrer" aria-label="在新窗口打开资源">
            <ExternalLink :size="15" />
          </a>
        </div>
      </article>
    </div>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑数字资源' : '新增数字资源'" width="min(640px, 94vw)" destroy-on-close>
      <el-form label-position="top">
        <el-form-item label="资源名称" required>
          <el-input v-model="form.title" maxlength="200" show-word-limit placeholder="例如：Vue 官方文档" />
        </el-form-item>
        <el-form-item label="网址">
          <el-input v-model="form.url" maxlength="2048" placeholder="https://example.com" />
        </el-form-item>
        <el-form-item label="资源描述">
          <el-input v-model="form.description" type="textarea" :rows="4" maxlength="4000" show-word-limit placeholder="记录用途、特点或使用说明…" />
        </el-form-item>
        <div class="form-two-columns">
          <el-form-item label="所属分类">
            <el-select v-model="form.categoryId" clearable placeholder="未分类" style="width: 100%">
              <el-option v-for="category in categories" :key="category.id" :label="category.name" :value="category.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="收藏">
            <el-switch v-model="form.favorite" active-text="已收藏" inactive-text="普通" />
          </el-form-item>
        </div>
        <el-form-item label="标签">
          <el-input v-model="form.tags" placeholder="多个标签使用逗号分隔" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitResource">保存资源</el-button>
      </template>
    </el-dialog>
  </div>
</template>
