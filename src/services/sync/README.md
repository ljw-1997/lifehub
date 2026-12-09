# Sync service (Phase 4)

Planned implementation: an IndexedDB Outbox, idempotent mutation IDs, soft-delete tombstones, server cursor / `updated_at` pull, Realtime invalidation, retry/backoff, and explicit conflict records. Do not use blind last-write-wins for concurrent edits.
