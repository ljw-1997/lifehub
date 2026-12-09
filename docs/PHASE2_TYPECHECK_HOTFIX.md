# LifeHub Phase 2 Type-check Hotfix

## Symptoms fixed

This hotfix addresses the TypeScript diagnostics reported in:

- `src/services/repositories/core.repository.ts`
- `src/services/repositories/profile.repository.ts`
- `src/services/repositories/knowledge.repository.ts`

## Root causes

1. The Supabase client expects each table's `Row`, `Insert`, and `Update` shapes to satisfy its generic record schema. The handwritten row interfaces did not declare an index signature, so the schema generic was not accepted and mutation values were inferred as `never`.
2. Dexie's `Table.update()` derives recursive key-path types from the full record. `LocalKnowledgeNote` includes a recursive Tiptap document tree (`content`), which caused a circular mapped-type error.
3. Cloud JSON was cast directly to a recursive Tiptap document type without runtime validation.

## Changes

- All Supabase row interfaces now explicitly extend `Record<string, unknown>`.
- Knowledge-note sync status is persisted with read-modify-`put()` instead of Dexie's recursive partial `update()` type.
- Cloud Tiptap JSON is validated before it enters the editor model. The validator checks node structure, attributes, marks, array content, and a maximum nesting depth of 100.
- Save input uses the same document validator.

## Files changed

- `src/types/database.types.ts`
- `src/services/repositories/knowledge.repository.ts`

## Static checks performed in the delivery environment

- A TypeScript schema-constraint test confirmed all nine table definitions satisfy the Supabase generic table contract.
- An isolated TypeScript check of the Tiptap JSON validator passed.
- Repository source was checked to confirm the problematic `knowledgeNotes.update()` call was removed.

A complete application `npm run type-check` and `npm run build` were not run in this environment because npm dependency installation timed out. Run both locally after applying this hotfix. The GitHub Actions workflow uses `npm run build`, which runs type-check before Vite build, so the type-check must pass before deployment.
