# Phase 3 TypeScript Hotfix — saveLocal generic inference

## Symptom
Four return-type errors were reported from `business.service.ts` at the `saveLocal(...)` call sites for daily records, resources, accounts, and transactions. TypeScript inferred the generic return shape too narrowly (`{ id; userId }`), so the returned object no longer matched the complete local record type.

## Change
- Replace the hand-written structural table parameter with Dexie's exported `Table<T, string>` type.
- Constrain `T` to `LocalBaseRecord`, which represents the shared fields of local records.
- Pass explicit generic arguments at all four call sites (`LocalDailyRecord`, `LocalResource`, `LocalAccount`, `LocalTransaction`) so inference cannot collapse the result to the shared base shape.
- Keep the runtime user-ownership check before writing. No type assertion or `any` cast was introduced.

## File changed
`src/services/business/business.service.ts`

## Validation
- A standalone strict TypeScript type test for the revised generic contract passed with TypeScript 5.8.3.
- The edited module was checked for TypeScript syntax using the installed TypeScript compiler API.
- Full application `vue-tsc --noEmit` and `vite build` were not run in this environment because npm dependency installation timed out. Run those commands in the project environment before merging/deploying.

## Apply
Replace the same path in the project with the file in this patch, or use the full fixed project archive.
