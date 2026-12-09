import Dexie, { type Table } from 'dexie'
import { ref } from 'vue'
import type {
  LocalAccount,
  LocalAttachment,
  LocalDailyRecord,
  LocalFinanceCategory,
  LocalKnowledgeNote,
  LocalResource,
  LocalResourceCategory,
  LocalTransaction,
} from '@/types/database'
import type { SyncConflict, SyncOperation } from '@/types/sync'

interface SyncMetaRecord {
  key: string
  value: string
  updatedAt: string
}

class LifeHubDatabase extends Dexie {
  dailyRecords!: Table<LocalDailyRecord, string>
  resources!: Table<LocalResource, string>
  resourceCategories!: Table<LocalResourceCategory, string>
  accounts!: Table<LocalAccount, string>
  financeCategories!: Table<LocalFinanceCategory, string>
  transactions!: Table<LocalTransaction, string>
  knowledgeNotes!: Table<LocalKnowledgeNote, string>
  attachments!: Table<LocalAttachment, string>
  outbox!: Table<SyncOperation, string>
  syncMeta!: Table<SyncMetaRecord, string>
  conflicts!: Table<SyncConflict, string>

  constructor() {
    super('lifehub-local')

    this.version(1).stores({
      dailyRecords: 'id,userId,recordDate,updatedAt,deletedAt',
      resources: 'id,userId,title,categoryId,updatedAt,deletedAt',
      transactions: 'id,userId,type,occurredAt,categoryId,updatedAt,deletedAt',
      knowledgeNotes: 'id,userId,title,updatedAt,deletedAt',
      attachments: 'id,userId,entityType,entityId,uploadStatus,updatedAt',
      outbox: 'mutationId,userId,entity,entityId,createdAt,status',
      syncMeta: 'key,updatedAt',
      conflicts: 'conflictId,userId,entity,entityId,detectedAt,resolution',
    })

    this.version(2)
      .stores({
        dailyRecords: 'id,userId,recordDate,updatedAt,deletedAt',
        resources: 'id,userId,title,categoryId,updatedAt,deletedAt',
        transactions: 'id,userId,type,occurredAt,categoryId,updatedAt,deletedAt',
        knowledgeNotes: 'id,userId,title,updatedAt,deletedAt,format,syncStatus',
        attachments: 'id,userId,entityType,entityId,uploadStatus,updatedAt',
        outbox: 'mutationId,userId,entity,entityId,createdAt,status',
        syncMeta: 'key,updatedAt',
        conflicts: 'conflictId,userId,entity,entityId,detectedAt,resolution',
      })
      .upgrade(async (transaction) => {
        await transaction.table('knowledgeNotes').toCollection().modify((record: Record<string, unknown>) => {
          if (typeof record.format !== 'string') record.format = 'markdown'
          if (typeof record.contentText !== 'string') {
            record.contentText = typeof record.content === 'string' ? record.content : ''
          }
          if (typeof record.syncStatus !== 'string') record.syncStatus = 'local-only'
        })
      })

    this.version(3).stores({
      dailyRecords: 'id,userId,recordDate,updatedAt,deletedAt',
      resources: 'id,userId,title,categoryId,updatedAt,deletedAt',
      resourceCategories: 'id,userId,name,sortOrder,updatedAt,deletedAt',
      accounts: 'id,userId,name,currency,sortOrder,updatedAt,deletedAt',
      financeCategories: 'id,userId,transactionType,name,sortOrder,updatedAt,deletedAt',
      transactions: 'id,userId,type,occurredAt,categoryId,updatedAt,deletedAt',
      knowledgeNotes: 'id,userId,title,updatedAt,deletedAt,format,syncStatus',
      attachments: 'id,userId,entityType,entityId,uploadStatus,updatedAt',
      outbox: 'mutationId,userId,entity,entityId,createdAt,status',
      syncMeta: 'key,updatedAt',
      conflicts: 'conflictId,userId,entity,entityId,detectedAt,resolution',
    })
  }
}

export const localDb = new LifeHubDatabase()
export const localDatabaseReady = ref(false)

export async function initializeLocalDatabase(): Promise<void> {
  await localDb.open()
  localDatabaseReady.value = true
}
