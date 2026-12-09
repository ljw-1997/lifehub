export type SyncEntity = 'daily_records' | 'resources' | 'transactions' | 'knowledge_notes' | 'attachments'
export type SyncAction = 'create' | 'update' | 'delete'

export interface SyncOperation {
  mutationId: string
  userId: string
  entity: SyncEntity
  entityId: string
  action: SyncAction
  payload: Record<string, unknown>
  createdAt: string
  retryCount: number
  status: 'pending' | 'processing' | 'failed'
}

export interface SyncConflict {
  conflictId: string
  userId: string
  entity: SyncEntity
  entityId: string
  localPayload: Record<string, unknown>
  remotePayload: Record<string, unknown>
  detectedAt: string
  resolution: 'unresolved' | 'local' | 'remote' | 'merged'
}
