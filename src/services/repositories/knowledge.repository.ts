import type { KnowledgeNoteRow, Json } from '@/types/database.types'
import type { LocalKnowledgeNote, TiptapDocument, TiptapNode } from '@/types/database'
import { localDb } from '@/services/database/local-db'
import { requireSupabase } from '@/services/supabase/client'

const MAX_TITLE_LENGTH = 200
const MAX_CONTENT_TEXT_LENGTH = 250_000
const MAX_CONTENT_JSON_BYTES = 1_900_000
const MAX_TAGS = 20
const MAX_TAG_LENGTH = 40

export interface KnowledgeNoteWrite {
  id?: string
  title: string
  contentJson: TiptapDocument
  contentText: string
  tags: string[]
  isFavorite: boolean
  isPinned: boolean
}

export interface KnowledgeListResult {
  notes: LocalKnowledgeNote[]
  source: 'cloud' | 'local'
  warning?: string
}

export interface KnowledgeWriteResult {
  note: LocalKnowledgeNote
  synced: boolean
  warning?: string
}

export async function listKnowledgeNotes(
  userId: string,
  cloudEnabled: boolean,
): Promise<KnowledgeListResult> {
  const cached = await localDb.knowledgeNotes.where('userId').equals(userId).toArray()
  const activeCached = cached.filter((note) => !note.deletedAt)

  if (!cloudEnabled) {
    return { notes: sortNotes(activeCached), source: 'local' }
  }

  try {
    const { data, error } = await requireSupabase()
      .from('knowledge_notes')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(500)

    if (error) throw error

    const cloudNotes = data.map(mapCloudNote)

    // A pending local edit/delete wins temporarily. Do not bulkPut over it: doing so
    // would silently lose an offline edit to an already-existing cloud note.
    const pendingLocal = cached.filter((note) => note.syncStatus !== 'synced')
    const protectedIds = new Set(pendingLocal.map((note) => note.id))
    const cloudRowsToCache = cloudNotes.filter((note) => !protectedIds.has(note.id))
    await localDb.knowledgeNotes.bulkPut(cloudRowsToCache)

    const visibleCloud = cloudNotes.filter((note) => !note.deletedAt && !protectedIds.has(note.id))
    const visiblePending = pendingLocal.filter((note) => !note.deletedAt)
    const hasLocalCloudOverlap = cloudNotes.some((note) => protectedIds.has(note.id))
    return {
      notes: sortNotes([...visibleCloud, ...visiblePending]),
      source: 'cloud',
      warning: hasLocalCloudOverlap
        ? '检测到本机存在尚未同步的笔记修改，已优先保留本机版本；自动冲突合并将在后续同步阶段实现。'
        : undefined,
    }
  } catch (error) {
    return {
      notes: sortNotes(activeCached),
      source: 'local',
      warning: friendlyCloudError(error),
    }
  }
}

export async function saveKnowledgeNote(
  userId: string,
  input: KnowledgeNoteWrite,
  cloudEnabled: boolean,
): Promise<KnowledgeWriteResult> {
  const validated = validateInput(input)
  const now = new Date().toISOString()
  const id = input.id ?? crypto.randomUUID()
  const existing = await localDb.knowledgeNotes.get(id)
  if (existing && existing.userId !== userId) {
    throw new Error('本机记录归属与当前账号不一致，已阻止覆盖。请刷新后重试。')
  }
  const localRecord: LocalKnowledgeNote = {
    id,
    userId,
    title: validated.title,
    content: validated.contentText,
    contentJson: validated.contentJson,
    contentText: validated.contentText,
    format: 'tiptap-json-v1',
    tags: validated.tags,
    isFavorite: input.isFavorite,
    isPinned: input.isPinned,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: cloudEnabled ? 'pending' : 'local-only',
  }

  // Local persistence happens first so a transient network failure cannot lose the draft.
  await localDb.knowledgeNotes.put(localRecord)

  if (!cloudEnabled) {
    return { note: localRecord, synced: false }
  }

  let cloudRow: KnowledgeNoteRow
  try {
    const { data, error } = await requireSupabase()
      .from('knowledge_notes')
      .upsert({
        id,
        user_id: userId,
        title: validated.title,
        content_json: validated.contentJson as unknown as Json,
        content_text: validated.contentText,
        tags: validated.tags,
        is_favorite: input.isFavorite,
        is_pinned: input.isPinned,
      }, { onConflict: 'id' })
      .select('*')
      .single()

    if (error) throw error
    cloudRow = data
  } catch (error) {
    return {
      note: localRecord,
      synced: false,
      warning: `本机已保存，但云端写入失败：${friendlyCloudError(error)}`,
    }
  }

  const saved = mapCloudNote(cloudRow)
  try {
    await localDb.knowledgeNotes.put(saved)
    return { note: saved, synced: true }
  } catch {
    // Cloud is authoritative after a successful response; a cache quota/error must
    // not be reported as a cloud failure or cause the user to retry blindly.
    return {
      note: saved,
      synced: true,
      warning: '云端已保存，但更新本机缓存失败。建议检查浏览器存储空间后刷新页面。',
    }
  }
}

export async function softDeleteKnowledgeNote(
  userId: string,
  id: string,
  cloudEnabled: boolean,
): Promise<{ synced: boolean; warning?: string }> {
  const existing = await localDb.knowledgeNotes.get(id)
  if (!existing || existing.userId !== userId) {
    throw new Error('找不到这条笔记，或当前账号无权操作。')
  }

  const deletedAt = new Date().toISOString()
  await localDb.knowledgeNotes.put({
    ...existing,
    deletedAt,
    updatedAt: deletedAt,
    syncStatus: cloudEnabled ? 'pending' : 'local-only',
  })

  if (!cloudEnabled) return { synced: false }

  try {
    const { data, error } = await requireSupabase()
      .from('knowledge_notes')
      .update({ deleted_at: deletedAt })
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .maybeSingle()

    if (error) throw error
    if (!data) throw new Error('云端没有确认这条笔记的删除状态，请刷新后检查。')

    try {
      // Dexie.Table.update() builds recursive key-path types from the entire
      // record. LocalKnowledgeNote.contentJson is a recursive Tiptap tree, so
      // those mapped types can become circular. Read-modify-put is type-safe
      // here and preserves every field on the existing local record.
      const current = await localDb.knowledgeNotes.get(id)
      if (current && current.userId === userId) {
        await localDb.knowledgeNotes.put({ ...current, syncStatus: 'synced' })
      }
    } catch {
      return { synced: true, warning: '云端已确认删除，但本机缓存状态更新失败；刷新后会重新拉取云端状态。' }
    }
    return { synced: true }
  } catch (error) {
    return {
      synced: false,
      warning: `本机已标记删除，但云端未确认：${friendlyCloudError(error)}`,
    }
  }
}

function mapCloudNote(row: KnowledgeNoteRow): LocalKnowledgeNote {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    content: row.content_text,
    contentJson: assertTiptapDocument(row.content_json),
    contentText: row.content_text,
    format: 'tiptap-json-v1',
    tags: row.tags ?? [],
    isFavorite: row.is_favorite,
    isPinned: row.is_pinned,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: 'synced',
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTiptapAttributes(value: unknown): value is Record<string, string | number | boolean | null> {
  return isRecord(value) && Object.values(value).every((item) =>
    item === null || ['string', 'number', 'boolean'].includes(typeof item),
  )
}

/** Validate cloud JSON before handing it to Tiptap. Cloud rows are untrusted input. */
function isTiptapNode(value: unknown, depth = 0): value is TiptapNode {
  if (depth > 100 || !isRecord(value) || typeof value.type !== 'string') return false

  if (value.text !== undefined && typeof value.text !== 'string') return false
  if (value.attrs !== undefined && !isTiptapAttributes(value.attrs)) return false
  if (value.marks !== undefined) {
    if (!Array.isArray(value.marks)) return false
    if (!value.marks.every((mark) => isRecord(mark)
      && typeof mark.type === 'string'
      && (mark.attrs === undefined || isTiptapAttributes(mark.attrs)))) return false
  }
  if (value.content !== undefined) {
    if (!Array.isArray(value.content)) return false
    if (!value.content.every((child) => isTiptapNode(child, depth + 1))) return false
  }

  return true
}

function isTiptapDocument(value: unknown): value is TiptapDocument {
  return isRecord(value)
    && value.type === 'doc'
    && Array.isArray(value.content)
    && value.content.every((node) => isTiptapNode(node))
}

function assertTiptapDocument(value: Json): TiptapDocument {
  if (!isTiptapDocument(value)) {
    throw new Error('云端笔记内容格式无效，已阻止将异常数据交给富文本编辑器。')
  }
  return value
}

function validateInput(input: KnowledgeNoteWrite): KnowledgeNoteWrite {
  const title = input.title.trim()
  const contentText = input.contentText.trim()

  if (!title) {
    throw new Error('笔记标题不能为空。')
  }
  if (title.length > MAX_TITLE_LENGTH) {
    throw new Error(`标题不能超过 ${MAX_TITLE_LENGTH} 个字符。`)
  }
  if (contentText.length > MAX_CONTENT_TEXT_LENGTH) {
    throw new Error('笔记内容过长，请拆分为多篇笔记。')
  }
  if (!isTiptapDocument(input.contentJson)) {
    throw new Error('笔记内容格式不正确，请刷新后重试。')
  }
  const serializedDocument = JSON.stringify(input.contentJson)
  const documentBytes = new TextEncoder().encode(serializedDocument).byteLength
  if (documentBytes > MAX_CONTENT_JSON_BYTES) {
    throw new Error('笔记富文本内容超过 1.9 MB，请压缩内容或拆分为多篇笔记。')
  }

  const tags = [...new Set(input.tags.map((tag) => tag.trim()).filter(Boolean))]
  if (tags.length > MAX_TAGS || tags.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    throw new Error(`标签最多 ${MAX_TAGS} 个，每个标签不超过 ${MAX_TAG_LENGTH} 个字符。`)
  }

  return { ...input, title, contentText, tags }
}

function sortNotes(notes: LocalKnowledgeNote[]): LocalKnowledgeNote[] {
  return [...notes].sort((a, b) => {
    const pinDelta = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned))
    if (pinDelta !== 0) return pinDelta
    return b.updatedAt.localeCompare(a.updatedAt)
  })
}

function friendlyCloudError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/relation .* does not exist|could not find the table|schema cache/i.test(message)) {
    return '知识库数据表尚未创建。请先在 Supabase SQL Editor 执行第二阶段迁移文件。'
  }
  if (/row-level security|violates row-level security|permission denied/i.test(message)) {
    return '数据库权限策略拒绝了此操作，请确认已应用最新 RLS 迁移并重新登录。'
  }
  if (/failed to fetch|network|fetch/i.test(message)) {
    return '网络不可用或云端暂时无法连接。'
  }
  return message
}
