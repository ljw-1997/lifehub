import { requireSupabase } from '@/services/supabase/client'
import type {
  AccountRow,
  DailyRecordRow,
  FinanceCategoryRow,
  ResourceCategoryRow,
  ResourceRow,
  TransactionRow,
} from '@/types/database.types'

const MAX_LIST_LIMIT = 500
const MAX_TRANSACTION_ROWS = 5000
const MAX_DAILY_CONTENT_BYTES = 1_048_576
const MAX_RESOURCE_DESCRIPTION_BYTES = 524_288
const MAX_TRANSACTION_NOTE_BYTES = 65_536

export type DailyRecordWrite = Pick<DailyRecordRow, 'record_date'> &
  Partial<Pick<DailyRecordRow, 'id' | 'title' | 'content' | 'mood' | 'tags'>>

export type ResourceCategoryWrite = Pick<ResourceCategoryRow, 'name'> &
  Partial<Pick<ResourceCategoryRow, 'id' | 'color' | 'sort_order'>>

export type ResourceWrite = Pick<ResourceRow, 'title'> &
  Partial<Pick<ResourceRow, 'id' | 'category_id' | 'url' | 'description' | 'tags' | 'is_favorite'>>

export type AccountWrite = Pick<AccountRow, 'name'> &
  Partial<Pick<AccountRow, 'id' | 'currency' | 'opening_balance_minor' | 'sort_order' | 'is_archived'>>

export type FinanceCategoryWrite = Pick<FinanceCategoryRow, 'transaction_type' | 'name'> &
  Partial<Pick<FinanceCategoryRow, 'id' | 'icon' | 'color' | 'sort_order' | 'is_archived'>>

export type TransactionWrite = Pick<TransactionRow, 'transaction_type' | 'amount_minor' | 'occurred_at'> &
  Partial<Pick<TransactionRow, 'id' | 'account_id' | 'category_id' | 'currency' | 'note'>>

function newId(): string {
  return crypto.randomUUID()
}

function normalizeLimit(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(Math.max(Math.floor(value), 1), MAX_LIST_LIMIT)
}

function validateName(value: string, label: string, maxLength: number): string {
  const normalized = value.trim()
  if (!normalized) throw new Error(`${label}不能为空。`)
  if (normalized.length > maxLength) throw new Error(`${label}不能超过 ${maxLength} 个字符。`)
  return normalized
}

function validateDate(value: string, label: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${label}必须使用 YYYY-MM-DD 格式。`)
  const parsed = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`${label}不是有效日期。`)
  }
  return value
}

function validateCurrency(value: string): string {
  const currency = value.trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('货币代码必须是三个英文字母，例如 CNY。')
  return currency
}

function validateColor(value: string): string {
  if (!/^#[0-9A-Fa-f]{6}$/.test(value)) throw new Error('颜色必须使用 #RRGGBB 格式。')
  return value
}

function validateSortOrder(value: number): number {
  if (!Number.isInteger(value) || value < -2_147_483_648 || value > 2_147_483_647) {
    throw new Error('排序值必须是有效的 32 位整数。')
  }
  return value
}

function validateSafeInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value)) throw new Error(`${label}必须是安全整数。`)
  return value
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength
}

function normalizeTags(value: string[] | undefined): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error('标签格式无效。')
  const tags = [...new Set(value.map((tag) => tag.trim()).filter(Boolean))]
  if (tags.length > 20) throw new Error('每条记录最多允许 20 个标签。')
  if (tags.some((tag) => tag.length > 40)) throw new Error('每个标签不能超过 40 个字符。')
  return tags
}

function normalizeHttpUrl(value?: string | null): string | null {
  if (!value?.trim()) return null
  let parsed: URL
  try {
    parsed = new URL(value.trim())
  } catch {
    throw new Error('资源链接不是有效的网址。')
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('资源链接只允许 HTTP 或 HTTPS 地址。')
  }
  return parsed.toString()
}

function assertChangedRow<T>(data: T | null, entityLabel: string): asserts data is T {
  if (!data) throw new Error(`${entityLabel}不存在或当前账号无权操作。`)
}

export async function listDailyRecords(userId: string, limit = 500): Promise<DailyRecordRow[]> {
  const client = requireSupabase()
  const pageSize = normalizeLimit(limit, 500)
  const rows: DailyRecordRow[] = []
  for (let offset = 0; offset <= MAX_TRANSACTION_ROWS; offset += pageSize) {
    const { data, error } = await client
      .from('daily_records')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('record_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)
    if (error) throw error
    rows.push(...data)
    if (rows.length > MAX_TRANSACTION_ROWS) {
      throw new Error(`每日记录超过 ${MAX_TRANSACTION_ROWS} 条加载上限，请缩小检索范围。`)
    }
    if (data.length < pageSize) break
  }
  return rows
}

export async function upsertDailyRecord(userId: string, input: DailyRecordWrite): Promise<DailyRecordRow> {
  const title = (input.title ?? '').trim()
  const content = input.content ?? ''
  const mood = input.mood?.trim() || null
  if (title.length > 200) throw new Error('日记标题不能超过 200 个字符。')
  if (byteLength(content) > MAX_DAILY_CONTENT_BYTES) throw new Error('日记正文不能超过 1 MiB。')
  if (mood && mood.length > 40) throw new Error('心情标签不能超过 40 个字符。')

  const { data, error } = await requireSupabase()
    .from('daily_records')
    .upsert({
      id: input.id ?? newId(),
      user_id: userId,
      record_date: validateDate(input.record_date, '记录日期'),
      title,
      content,
      mood,
      tags: normalizeTags(input.tags),
    }, { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function softDeleteDailyRecord(userId: string, id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('daily_records')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  assertChangedRow(data, '每日记录')
}

export async function listResourceCategories(userId: string): Promise<ResourceCategoryRow[]> {
  const { data, error } = await requireSupabase()
    .from('resource_categories')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .order('sort_order')
    .order('name')
  if (error) throw error
  return data
}

export async function upsertResourceCategory(userId: string, input: ResourceCategoryWrite): Promise<ResourceCategoryRow> {
  const { data, error } = await requireSupabase()
    .from('resource_categories')
    .upsert({
      id: input.id ?? newId(),
      user_id: userId,
      name: validateName(input.name, '资源分类名称', 80),
      color: validateColor(input.color ?? '#64748b'),
      sort_order: validateSortOrder(input.sort_order ?? 0),
    }, { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function listResources(userId: string, limit = 500): Promise<ResourceRow[]> {
  const client = requireSupabase()
  const pageSize = normalizeLimit(limit, 500)
  const rows: ResourceRow[] = []
  for (let offset = 0; offset <= MAX_TRANSACTION_ROWS; offset += pageSize) {
    const { data, error } = await client
      .from('resources')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)
    if (error) throw error
    rows.push(...data)
    if (rows.length > MAX_TRANSACTION_ROWS) {
      throw new Error(`数字资源超过 ${MAX_TRANSACTION_ROWS} 条加载上限，请缩小检索范围。`)
    }
    if (data.length < pageSize) break
  }
  return rows
}

export async function upsertResource(userId: string, input: ResourceWrite): Promise<ResourceRow> {
  const description = input.description ?? ''
  if (byteLength(description) > MAX_RESOURCE_DESCRIPTION_BYTES) {
    throw new Error('资源描述不能超过 512 KiB。')
  }
  if (input.category_id) {
    const { data: category, error: categoryError } = await requireSupabase()
      .from('resource_categories')
      .select('id, deleted_at')
      .eq('id', input.category_id)
      .eq('user_id', userId)
      .maybeSingle()
    if (categoryError) throw categoryError
    if (!category || category.deleted_at) throw new Error('所选资源分类不存在或已停用。')
  }
  const { data, error } = await requireSupabase()
    .from('resources')
    .upsert({
      id: input.id ?? newId(),
      user_id: userId,
      title: validateName(input.title, '资源名称', 200),
      category_id: input.category_id ?? null,
      url: normalizeHttpUrl(input.url),
      description,
      tags: normalizeTags(input.tags),
      is_favorite: input.is_favorite ?? false,
    }, { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function listAccounts(userId: string): Promise<AccountRow[]> {
  const { data, error } = await requireSupabase()
    .from('accounts')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .eq('is_archived', false)
    .order('sort_order')
    .order('name')
  if (error) throw error
  return data
}

export async function upsertAccount(userId: string, input: AccountWrite): Promise<AccountRow> {
  const openingBalance = validateSafeInteger(input.opening_balance_minor ?? 0, '账户期初余额')
  const { data, error } = await requireSupabase()
    .from('accounts')
    .upsert({
      id: input.id ?? newId(),
      user_id: userId,
      name: validateName(input.name, '账户名称', 80),
      currency: validateCurrency(input.currency ?? 'CNY'),
      opening_balance_minor: openingBalance,
      sort_order: validateSortOrder(input.sort_order ?? 0),
      is_archived: input.is_archived ?? false,
    }, { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function listFinanceCategories(
  userId: string,
  transactionType?: 'income' | 'expense',
): Promise<FinanceCategoryRow[]> {
  let query = requireSupabase()
    .from('finance_categories')
    .select('*')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .eq('is_archived', false)
    .order('sort_order')
    .order('name')
  if (transactionType) query = query.eq('transaction_type', transactionType)
  const { data, error } = await query
  if (error) throw error
  return data
}

export async function upsertFinanceCategory(
  userId: string,
  input: FinanceCategoryWrite,
): Promise<FinanceCategoryRow> {
  const { data, error } = await requireSupabase()
    .from('finance_categories')
    .upsert({
      id: input.id ?? newId(),
      user_id: userId,
      transaction_type: input.transaction_type,
      name: validateName(input.name, '收支分类名称', 80),
      icon: input.icon ?? null,
      color: validateColor(input.color ?? '#64748b'),
      sort_order: validateSortOrder(input.sort_order ?? 0),
      is_archived: input.is_archived ?? false,
    }, { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function listTransactions(
  userId: string,
  fromDate?: string,
  toDate?: string,
  limit = 500,
): Promise<TransactionRow[]> {
  const validFrom = fromDate ? validateDate(fromDate, '开始日期') : undefined
  const validTo = toDate ? validateDate(toDate, '结束日期') : undefined
  if (validFrom && validTo && validFrom > validTo) throw new Error('开始日期不能晚于结束日期。')

  const pageSize = normalizeLimit(limit, 500)
  const rows: TransactionRow[] = []
  for (let offset = 0; offset <= MAX_TRANSACTION_ROWS; offset += pageSize) {
    let query = requireSupabase()
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('occurred_at', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)
    if (validFrom) query = query.gte('occurred_at', validFrom)
    if (validTo) query = query.lte('occurred_at', validTo)
    const { data, error } = await query
    if (error) throw error
    rows.push(...data)
    if (rows.length > MAX_TRANSACTION_ROWS) {
      throw new Error(`当前查询超过 ${MAX_TRANSACTION_ROWS} 笔账单上限，请缩小日期范围后重试。`)
    }
    if (data.length < pageSize) break
  }
  return rows
}

export async function upsertTransaction(userId: string, input: TransactionWrite): Promise<TransactionRow> {
  if (!Number.isSafeInteger(input.amount_minor) || input.amount_minor <= 0) {
    throw new Error('金额必须是大于 0 的安全整数分值。')
  }
  const note = input.note ?? ''
  if (byteLength(note) > MAX_TRANSACTION_NOTE_BYTES) throw new Error('账单备注不能超过 64 KiB。')
  const currency = validateCurrency(input.currency ?? 'CNY')

  if (input.account_id) {
    const { data: account, error: accountError } = await requireSupabase()
      .from('accounts')
      .select('id, currency, is_archived, deleted_at')
      .eq('id', input.account_id)
      .eq('user_id', userId)
      .maybeSingle()
    if (accountError) throw accountError
    if (!account || account.deleted_at || account.is_archived) throw new Error('所选资金账户不存在或不可用。')
    if (account.currency !== currency) throw new Error('账单币种必须与所选资金账户一致。')
  }
  if (input.category_id) {
    const { data: category, error: categoryError } = await requireSupabase()
      .from('finance_categories')
      .select('id, transaction_type, is_archived, deleted_at')
      .eq('id', input.category_id)
      .eq('user_id', userId)
      .maybeSingle()
    if (categoryError) throw categoryError
    if (!category || category.deleted_at || category.is_archived) throw new Error('所选收支分类不存在或已停用。')
    if (category.transaction_type !== input.transaction_type) throw new Error('收支分类与账单类型不匹配。')
  }

  const { data, error } = await requireSupabase()
    .from('transactions')
    .upsert({
      id: input.id ?? newId(),
      user_id: userId,
      transaction_type: input.transaction_type,
      amount_minor: input.amount_minor,
      occurred_at: validateDate(input.occurred_at, '交易日期'),
      account_id: input.account_id ?? null,
      category_id: input.category_id ?? null,
      currency,
      note,
    }, { onConflict: 'id' })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function softDeleteTransaction(userId: string, id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('transactions')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  assertChangedRow(data, '交易记录')
}

export async function softDeleteResource(userId: string, id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('resources')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  assertChangedRow(data, '数字资源')
}

export async function softDeleteResourceCategory(userId: string, id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('resource_categories')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  assertChangedRow(data, '资源分类')
}

export async function softDeleteAccount(userId: string, id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('accounts')
    .update({ deleted_at: new Date().toISOString(), is_archived: true })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  assertChangedRow(data, '资金账户')
}

export async function softDeleteFinanceCategory(userId: string, id: string): Promise<void> {
  const { data, error } = await requireSupabase()
    .from('finance_categories')
    .update({ deleted_at: new Date().toISOString(), is_archived: true })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  assertChangedRow(data, '收支分类')
}
