/**
 * Application-facing Supabase schema types.
 * Keep in sync with supabase/migrations/20261209170000_lifehub_core_schema.sql.
 * Regenerate from the Supabase Dashboard/CLI after applying schema changes.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type TableDefinition<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export interface ProfileRow extends Record<string, unknown> {
  id: string
  github_username: string | null
  display_name: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface DailyRecordRow extends Record<string, unknown> {
  id: string
  user_id: string
  record_date: string
  title: string
  content: string
  mood: string | null
  tags: string[]
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface ResourceCategoryRow extends Record<string, unknown> {
  id: string
  user_id: string
  name: string
  color: string
  sort_order: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface ResourceRow extends Record<string, unknown> {
  id: string
  user_id: string
  category_id: string | null
  title: string
  url: string | null
  description: string
  tags: string[]
  is_favorite: boolean
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface AccountRow extends Record<string, unknown> {
  id: string
  user_id: string
  name: string
  currency: string
  opening_balance_minor: number
  sort_order: number
  is_archived: boolean
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface FinanceCategoryRow extends Record<string, unknown> {
  id: string
  user_id: string
  transaction_type: 'income' | 'expense'
  name: string
  icon: string | null
  color: string
  sort_order: number
  is_archived: boolean
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface TransactionRow extends Record<string, unknown> {
  id: string
  user_id: string
  account_id: string | null
  category_id: string | null
  transaction_type: 'income' | 'expense'
  amount_minor: number
  currency: string
  occurred_at: string
  note: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface KnowledgeNoteRow extends Record<string, unknown> {
  id: string
  user_id: string
  title: string
  content_json: Json
  content_text: string
  tags: string[]
  is_favorite: boolean
  is_pinned: boolean
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface AttachmentRow extends Record<string, unknown> {
  id: string
  user_id: string
  entity_type: 'daily' | 'resource' | 'transaction' | 'knowledge'
  entity_id: string
  storage_path: string
  file_name: string
  mime_type: string
  size_bytes: number
  sha256: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface Database {
  public: {
    Tables: {
      profiles: TableDefinition<
        ProfileRow,
        Pick<ProfileRow, 'id'> & Partial<Omit<ProfileRow, 'id' | 'created_at' | 'updated_at'>>,
        Partial<Omit<ProfileRow, 'id' | 'created_at'>>
      >
      daily_records: TableDefinition<
        DailyRecordRow,
        Pick<DailyRecordRow, 'user_id' | 'record_date'> & Partial<Omit<DailyRecordRow, 'user_id' | 'created_at' | 'updated_at'>>,
        Partial<Omit<DailyRecordRow, 'id' | 'user_id' | 'created_at'>>
      >
      resource_categories: TableDefinition<
        ResourceCategoryRow,
        Pick<ResourceCategoryRow, 'user_id' | 'name'> & Partial<Omit<ResourceCategoryRow, 'user_id' | 'name' | 'created_at' | 'updated_at'>>,
        Partial<Omit<ResourceCategoryRow, 'id' | 'user_id' | 'created_at'>>
      >
      resources: TableDefinition<
        ResourceRow,
        Pick<ResourceRow, 'user_id' | 'title'> & Partial<Omit<ResourceRow, 'user_id' | 'title' | 'created_at' | 'updated_at'>>,
        Partial<Omit<ResourceRow, 'id' | 'user_id' | 'created_at'>>
      >
      accounts: TableDefinition<
        AccountRow,
        Pick<AccountRow, 'user_id' | 'name'> & Partial<Omit<AccountRow, 'user_id' | 'name' | 'created_at' | 'updated_at'>>,
        Partial<Omit<AccountRow, 'id' | 'user_id' | 'created_at'>>
      >
      finance_categories: TableDefinition<
        FinanceCategoryRow,
        Pick<FinanceCategoryRow, 'user_id' | 'transaction_type' | 'name'> & Partial<Omit<FinanceCategoryRow, 'user_id' | 'transaction_type' | 'name' | 'created_at' | 'updated_at'>>,
        Partial<Omit<FinanceCategoryRow, 'id' | 'user_id' | 'created_at'>>
      >
      transactions: TableDefinition<
        TransactionRow,
        Pick<TransactionRow, 'user_id' | 'transaction_type' | 'amount_minor' | 'occurred_at'> & Partial<Omit<TransactionRow, 'user_id' | 'transaction_type' | 'amount_minor' | 'occurred_at' | 'created_at' | 'updated_at'>>,
        Partial<Omit<TransactionRow, 'id' | 'user_id' | 'created_at'>>
      >
      knowledge_notes: TableDefinition<
        KnowledgeNoteRow,
        Pick<KnowledgeNoteRow, 'user_id'> & Partial<Omit<KnowledgeNoteRow, 'user_id' | 'created_at' | 'updated_at'>>,
        Partial<Omit<KnowledgeNoteRow, 'id' | 'user_id' | 'created_at'>>
      >
      attachments: TableDefinition<
        AttachmentRow,
        Pick<AttachmentRow, 'user_id' | 'entity_type' | 'entity_id' | 'storage_path' | 'file_name' | 'mime_type' | 'size_bytes'> & Partial<Omit<AttachmentRow, 'user_id' | 'entity_type' | 'entity_id' | 'storage_path' | 'file_name' | 'mime_type' | 'size_bytes' | 'created_at' | 'updated_at'>>,
        Partial<Omit<AttachmentRow, 'id' | 'user_id' | 'created_at'>>
      >
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
