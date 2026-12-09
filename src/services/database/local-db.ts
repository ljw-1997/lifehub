import Dexie, { type Table } from 'dexie'
import { ref } from 'vue'
import type {
  LocalAttachment,
  LocalDailyRecord,
  LocalKnowledgeNote,
  LocalResource,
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
  }
}

export const localDb = new LifeHubDatabase()
export const localDatabaseReady = ref(false)

export async function initializeLocalDatabase(): Promise<void> {
  await localDb.open()
  localDatabaseReady.value = true
}
