import type { Table } from 'dexie'
import {
  listAccounts as listCloudAccounts,
  listDailyRecords as listCloudDailyRecords,
  listFinanceCategories as listCloudFinanceCategories,
  listResourceCategories as listCloudResourceCategories,
  listResources as listCloudResources,
  listTransactions as listCloudTransactions,
  softDeleteDailyRecord as deleteCloudDailyRecord,
  softDeleteResource as deleteCloudResource,
  softDeleteTransaction as deleteCloudTransaction,
  upsertAccount as saveCloudAccount,
  upsertDailyRecord as saveCloudDailyRecord,
  upsertFinanceCategory as saveCloudFinanceCategory,
  upsertResource as saveCloudResource,
  upsertResourceCategory as saveCloudResourceCategory,
  upsertTransaction as saveCloudTransaction,
} from '@/services/repositories/core.repository'
import { localDb } from '@/services/database/local-db'
import type {
  LocalAccount,
  LocalBaseRecord,
  LocalDailyRecord,
  LocalFinanceCategory,
  LocalResource,
  LocalResourceCategory,
  LocalTransaction,
} from '@/types/database'
import type {
  AccountRow,
  DailyRecordRow,
  FinanceCategoryRow,
  ResourceCategoryRow,
  ResourceRow,
  TransactionRow,
} from '@/types/database.types'

export type EntryType = 'income' | 'expense'

export interface DailyEntryInput {
  id?: string
  recordDate: string
  title: string
  content: string
  mood: string
  tags: string[]
}

export interface ResourceEntryInput {
  id?: string
  title: string
  url: string
  description: string
  categoryId: string | null
  tags: string[]
  favorite: boolean
}

export interface AccountEntryInput {
  id?: string
  name: string
  currency: string
  openingBalanceMinor: number
}

export interface FinanceCategoryInput {
  id?: string
  transactionType: EntryType
  name: string
  color?: string
}

export interface TransactionEntryInput {
  id?: string
  type: EntryType
  amountMinor: number
  currency: string
  occurredAt: string
  categoryId: string | null
  accountId: string | null
  note: string
}

export interface DataMode {
  cloud: boolean
}

const MAX_TAGS = 20
const MAX_TAG_LENGTH = 40
const MAX_TITLE_LENGTH = 200
const MAX_DAILY_BYTES = 1_048_576
const MAX_RESOURCE_DESCRIPTION_BYTES = 524_288
const MAX_NOTE_BYTES = 65_536

function id(): string {
  return crypto.randomUUID()
}

function now(): string {
  return new Date().toISOString()
}

function validateUserId(userId: string): void {
  if (!userId.trim()) throw new Error('当前用户身份无效，请重新登录后重试。')
}

function cleanTags(tags: string[]): string[] {
  if (!Array.isArray(tags)) throw new Error('标签格式无效。')
  const normalized = [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))]
  if (normalized.length > MAX_TAGS) throw new Error(`最多添加 ${MAX_TAGS} 个标签。`)
  if (normalized.some((tag) => tag.length > MAX_TAG_LENGTH)) {
    throw new Error(`每个标签不能超过 ${MAX_TAG_LENGTH} 个字符。`)
  }
  return normalized
}

function validateDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('日期格式无效。')
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error('请输入有效日期。')
  }
  return value
}

function validateCurrency(value: string): string {
  const currency = value.trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(currency)) throw new Error('货币代码必须为三个英文字母。')
  return currency
}

function validateText(value: string, label: string, maxLength: number, required = false): string {
  const normalized = value.trim()
  if (required && !normalized) throw new Error(`${label}不能为空。`)
  if (normalized.length > maxLength) throw new Error(`${label}不能超过 ${maxLength} 个字符。`)
  return normalized
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength
}

function toDailyEntry(row: DailyRecordRow): LocalDailyRecord {
  return {
    id: row.id,
    userId: row.user_id,
    recordDate: row.record_date,
    title: row.title,
    content: row.content,
    mood: row.mood,
    tags: row.tags ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

function toResourceCategory(row: ResourceCategoryRow): LocalResourceCategory {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    color: row.color,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

function toResource(row: ResourceRow): LocalResource {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    url: row.url,
    description: row.description,
    categoryId: row.category_id,
    tags: row.tags ?? [],
    favorite: row.is_favorite,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

function toAccount(row: AccountRow): LocalAccount {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    currency: row.currency,
    openingBalanceMinor: row.opening_balance_minor,
    sortOrder: row.sort_order,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

function toFinanceCategory(row: FinanceCategoryRow): LocalFinanceCategory {
  return {
    id: row.id,
    userId: row.user_id,
    transactionType: row.transaction_type,
    name: row.name,
    icon: row.icon,
    color: row.color,
    sortOrder: row.sort_order,
    isArchived: row.is_archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

function toTransaction(row: TransactionRow): LocalTransaction {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.transaction_type,
    amountMinor: row.amount_minor,
    currency: row.currency,
    categoryId: row.category_id,
    accountId: row.account_id,
    occurredAt: row.occurred_at,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }
}

async function saveLocal<T extends LocalBaseRecord>(
  table: Table<T, string>,
  record: T,
  userId: string,
): Promise<T> {
  validateUserId(userId)
  const existing = await table.get(record.id)
  if (existing && existing.userId !== userId) {
    throw new Error('本地记录归属与当前用户不一致，已阻止覆盖。')
  }
  await table.put(record)
  return record
}

export async function listDailyEntries(userId: string, mode: DataMode): Promise<LocalDailyRecord[]> {
  validateUserId(userId)
  if (mode.cloud) return (await listCloudDailyRecords(userId, 500)).map(toDailyEntry)
  return (await localDb.dailyRecords.where('userId').equals(userId).toArray())
    .filter((row) => !row.deletedAt)
    .sort((a, b) => b.recordDate.localeCompare(a.recordDate) || b.updatedAt.localeCompare(a.updatedAt))
}

export async function saveDailyEntry(
  userId: string,
  input: DailyEntryInput,
  mode: DataMode,
): Promise<LocalDailyRecord> {
  validateUserId(userId)
  const title = validateText(input.title, '标题', MAX_TITLE_LENGTH)
  const content = input.content ?? ''
  if (byteLength(content) > MAX_DAILY_BYTES) throw new Error('每日记录正文不能超过 1 MiB。')
  const mood = validateText(input.mood, '心情', 40) || null
  const tags = cleanTags(input.tags)
  const recordDate = validateDate(input.recordDate)
  if (mode.cloud) {
    return toDailyEntry(await saveCloudDailyRecord(userId, {
      id: input.id,
      record_date: recordDate,
      title,
      content,
      mood,
      tags,
    }))
  }
  const existing = input.id ? await localDb.dailyRecords.get(input.id) : undefined
  const timestamp = now()
  const record: LocalDailyRecord = {
    id: input.id ?? id(), userId, recordDate, title, content, mood, tags,
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  }
  return saveLocal<LocalDailyRecord>(localDb.dailyRecords, record, userId)
}

export async function deleteDailyEntry(userId: string, entryId: string, mode: DataMode): Promise<void> {
  validateUserId(userId)
  if (mode.cloud) return deleteCloudDailyRecord(userId, entryId)
  const existing = await localDb.dailyRecords.get(entryId)
  if (!existing || existing.userId !== userId || existing.deletedAt) throw new Error('记录不存在或无权删除。')
  const timestamp = now()
  await localDb.dailyRecords.put({ ...existing, deletedAt: timestamp, updatedAt: timestamp })
}

export async function listResourceCategories(userId: string, mode: DataMode): Promise<LocalResourceCategory[]> {
  validateUserId(userId)
  if (mode.cloud) return (await listCloudResourceCategories(userId)).map(toResourceCategory)
  return (await localDb.resourceCategories.where('userId').equals(userId).toArray())
    .filter((row) => !row.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
}

export async function saveResourceCategory(
  userId: string,
  name: string,
  mode: DataMode,
): Promise<LocalResourceCategory> {
  validateUserId(userId)
  const normalizedName = validateText(name, '分类名称', 80, true)
  if (mode.cloud) return toResourceCategory(await saveCloudResourceCategory(userId, { name: normalizedName }))
  const all = await localDb.resourceCategories.where('userId').equals(userId).toArray()
  if (all.some((item) => !item.deletedAt && item.name.toLocaleLowerCase() === normalizedName.toLocaleLowerCase())) {
    throw new Error('该资源分类已经存在。')
  }
  const timestamp = now()
  const record: LocalResourceCategory = {
    id: id(), userId, name: normalizedName, color: '#64748b', sortOrder: all.length,
    createdAt: timestamp, updatedAt: timestamp, deletedAt: null,
  }
  await localDb.resourceCategories.put(record)
  return record
}

export async function listResourceEntries(userId: string, mode: DataMode): Promise<LocalResource[]> {
  validateUserId(userId)
  if (mode.cloud) return (await listCloudResources(userId, 500)).map(toResource)
  return (await localDb.resources.where('userId').equals(userId).toArray())
    .filter((row) => !row.deletedAt).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function saveResourceEntry(
  userId: string,
  input: ResourceEntryInput,
  mode: DataMode,
): Promise<LocalResource> {
  validateUserId(userId)
  const title = validateText(input.title, '资源名称', MAX_TITLE_LENGTH, true)
  const description = input.description ?? ''
  if (byteLength(description) > MAX_RESOURCE_DESCRIPTION_BYTES) throw new Error('资源描述不能超过 512 KiB。')
  const tags = cleanTags(input.tags)
  const url = input.url.trim()
  if (url) {
    let parsed: URL
    try { parsed = new URL(url) } catch { throw new Error('请输入有效的网址。') }
    if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error('资源链接只允许 HTTP 或 HTTPS。')
  }
  if (mode.cloud) {
    return toResource(await saveCloudResource(userId, {
      id: input.id, title, description, url: url || null,
      category_id: input.categoryId, tags, is_favorite: input.favorite,
    }))
  }
  if (input.categoryId) {
    const category = await localDb.resourceCategories.get(input.categoryId)
    if (!category || category.userId !== userId || category.deletedAt) {
      throw new Error('所选资源分类不存在或不可用。')
    }
  }
  const existing = input.id ? await localDb.resources.get(input.id) : undefined
  const timestamp = now()
  const record: LocalResource = {
    id: input.id ?? id(), userId, title, description, url: url || null,
    categoryId: input.categoryId, tags, favorite: input.favorite,
    createdAt: existing?.createdAt ?? timestamp, updatedAt: timestamp, deletedAt: null,
  }
  return saveLocal<LocalResource>(localDb.resources, record, userId)
}

export async function deleteResourceEntry(userId: string, entryId: string, mode: DataMode): Promise<void> {
  validateUserId(userId)
  if (mode.cloud) return deleteCloudResource(userId, entryId)
  const existing = await localDb.resources.get(entryId)
  if (!existing || existing.userId !== userId || existing.deletedAt) throw new Error('资源不存在或无权删除。')
  const timestamp = now()
  await localDb.resources.put({ ...existing, deletedAt: timestamp, updatedAt: timestamp })
}

export async function listFinanceAccounts(userId: string, mode: DataMode): Promise<LocalAccount[]> {
  validateUserId(userId)
  if (mode.cloud) return (await listCloudAccounts(userId)).map(toAccount)
  return (await localDb.accounts.where('userId').equals(userId).toArray())
    .filter((row) => !row.deletedAt && !row.isArchived).sort((a, b) => a.sortOrder - b.sortOrder)
}

export async function saveFinanceAccount(
  userId: string,
  input: AccountEntryInput,
  mode: DataMode,
): Promise<LocalAccount> {
  validateUserId(userId)
  const name = validateText(input.name, '账户名称', 80, true)
  const currency = validateCurrency(input.currency)
  if (!Number.isSafeInteger(input.openingBalanceMinor)) throw new Error('期初余额必须是有效整数分值。')
  if (mode.cloud) return toAccount(await saveCloudAccount(userId, {
    id: input.id, name, currency, opening_balance_minor: input.openingBalanceMinor,
  }))
  const existing = input.id ? await localDb.accounts.get(input.id) : undefined
  const timestamp = now()
  const record: LocalAccount = {
    id: input.id ?? id(), userId, name, currency,
    openingBalanceMinor: input.openingBalanceMinor, sortOrder: existing?.sortOrder ?? 0,
    isArchived: false, createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp, deletedAt: null,
  }
  return saveLocal<LocalAccount>(localDb.accounts, record, userId)
}

export async function listFinanceCategoryEntries(
  userId: string,
  mode: DataMode,
  transactionType?: EntryType,
): Promise<LocalFinanceCategory[]> {
  validateUserId(userId)
  if (mode.cloud) return (await listCloudFinanceCategories(userId, transactionType)).map(toFinanceCategory)
  return (await localDb.financeCategories.where('userId').equals(userId).toArray())
    .filter((row) => !row.deletedAt && !row.isArchived && (!transactionType || row.transactionType === transactionType))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
}

export async function saveFinanceCategory(
  userId: string,
  input: FinanceCategoryInput,
  mode: DataMode,
): Promise<LocalFinanceCategory> {
  validateUserId(userId)
  const name = validateText(input.name, '分类名称', 80, true)
  if (mode.cloud) return toFinanceCategory(await saveCloudFinanceCategory(userId, {
    id: input.id, transaction_type: input.transactionType, name, color: input.color ?? '#64748b',
  }))
  const existingRows = await localDb.financeCategories.where('userId').equals(userId).toArray()
  if (existingRows.some((item) => !item.deletedAt && item.transactionType === input.transactionType
    && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    throw new Error('该收支分类已经存在。')
  }
  const timestamp = now()
  const record: LocalFinanceCategory = {
    id: id(), userId, transactionType: input.transactionType, name,
    color: input.color ?? '#64748b', sortOrder: existingRows.length,
    isArchived: false, createdAt: timestamp, updatedAt: timestamp, deletedAt: null,
  }
  await localDb.financeCategories.put(record)
  return record
}

export async function listFinanceEntries(
  userId: string,
  mode: DataMode,
  fromDate: string,
  toDate: string,
): Promise<LocalTransaction[]> {
  validateUserId(userId)
  validateDate(fromDate)
  validateDate(toDate)
  if (fromDate > toDate) throw new Error('开始日期不能晚于结束日期。')
  if (mode.cloud) {
    return (await listCloudTransactions(userId, fromDate, toDate, 500)).map(toTransaction)
  }
  return (await localDb.transactions.where('userId').equals(userId).toArray())
    .filter((row) => !row.deletedAt && row.occurredAt >= fromDate && row.occurredAt <= toDate)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt))
}

export async function saveFinanceEntry(
  userId: string,
  input: TransactionEntryInput,
  mode: DataMode,
): Promise<LocalTransaction> {
  validateUserId(userId)
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) throw new Error('金额必须大于 0。')
  if (byteLength(input.note) > MAX_NOTE_BYTES) throw new Error('备注不能超过 64 KiB。')
  const occurredAt = validateDate(input.occurredAt)
  const currency = validateCurrency(input.currency)
  if (mode.cloud) return toTransaction(await saveCloudTransaction(userId, {
    id: input.id, transaction_type: input.type, amount_minor: input.amountMinor,
    currency, occurred_at: occurredAt, category_id: input.categoryId,
    account_id: input.accountId, note: input.note,
  }))
  if (input.accountId) {
    const account = await localDb.accounts.get(input.accountId)
    if (!account || account.userId !== userId || account.deletedAt || account.isArchived) {
      throw new Error('所选资金账户不存在或不可用。')
    }
    if (account.currency !== currency) throw new Error('账单币种必须与所选资金账户一致。')
  }
  if (input.categoryId) {
    const category = await localDb.financeCategories.get(input.categoryId)
    if (!category || category.userId !== userId || category.deletedAt || category.isArchived) {
      throw new Error('所选收支分类不存在或不可用。')
    }
    if (category.transactionType !== input.type) throw new Error('收支分类与账单类型不匹配。')
  }
  const existing = input.id ? await localDb.transactions.get(input.id) : undefined
  const timestamp = now()
  const record: LocalTransaction = {
    id: input.id ?? id(), userId, type: input.type, amountMinor: input.amountMinor,
    currency, occurredAt, categoryId: input.categoryId, accountId: input.accountId,
    note: input.note, createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp, deletedAt: null,
  }
  return saveLocal<LocalTransaction>(localDb.transactions, record, userId)
}

export async function deleteFinanceEntry(userId: string, entryId: string, mode: DataMode): Promise<void> {
  validateUserId(userId)
  if (mode.cloud) return deleteCloudTransaction(userId, entryId)
  const existing = await localDb.transactions.get(entryId)
  if (!existing || existing.userId !== userId || existing.deletedAt) throw new Error('账单不存在或无权删除。')
  const timestamp = now()
  await localDb.transactions.put({ ...existing, deletedAt: timestamp, updatedAt: timestamp })
}
