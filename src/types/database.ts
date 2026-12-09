export interface LocalBaseRecord {
  id: string
  userId: string
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export interface LocalDailyRecord extends LocalBaseRecord {
  recordDate: string
  title: string
  content: string
  mood?: string | null
  tags: string[]
}

export interface LocalResource extends LocalBaseRecord {
  title: string
  url?: string | null
  description?: string | null
  categoryId?: string | null
  tags: string[]
  favorite: boolean
}

export interface LocalTransaction extends LocalBaseRecord {
  type: 'income' | 'expense'
  amountMinor: number
  currency: string
  categoryId?: string | null
  accountId?: string | null
  occurredAt: string
  note?: string | null
}

export interface TiptapDocument {
  type: 'doc'
  content?: TiptapNode[]
}

export interface TiptapNode {
  type: string
  text?: string
  attrs?: Record<string, string | number | boolean | null>
  marks?: Array<{ type: string; attrs?: Record<string, string | number | boolean | null> }>
  content?: TiptapNode[]
}

export interface LocalKnowledgeNote extends LocalBaseRecord {
  title: string
  /** Plain-text compatibility field for Phase 1 / older local records. */
  content: string
  /** Structured Tiptap JSON document; optional for legacy local notes. */
  contentJson?: TiptapDocument
  contentText?: string
  format: 'markdown' | 'tiptap-json-v1'
  tags: string[]
  isFavorite?: boolean
  isPinned?: boolean
  syncStatus?: 'synced' | 'local-only' | 'pending'
}

export interface LocalAttachment extends LocalBaseRecord {
  entityType: 'daily' | 'resource' | 'transaction' | 'knowledge'
  entityId: string
  fileName: string
  mimeType: string
  size: number
  blob?: Blob
  storagePath?: string
  uploadStatus: 'local' | 'pending' | 'uploaded' | 'failed'
}
