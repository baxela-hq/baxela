# Phase P — Catalog I: data layer

Written against MASTER v0.3 · Track: Catalog δ · Executor: agent · Depends on: J, I · Parallel with: M/N/O

## Goal

Port Catalog's entire data layer (23 migrations, 27 models, relations, scopes) — the largest schema in the platform — WITHOUT routes: entities + TypeORM migrations + repositories + DDL parity. Q/R build the APIs on top. Splitting Catalog this way lets T (Discount) and W (Inventory) unblock early.

Laravel source: `apps/backend/Modules/Catalog/{app/{Schemas,Models,Repositories},database/migrations}`.

## Steps

1. Loop 0 with care: Catalog is 19,081 LOC total — this phase touches only `Schemas/` (all entity schemas + Module.php), `Models/` (27), `Repositories/`, and `database/migrations/` (23). Read every model fully; map the relation graph on paper first (products ↔ categories ↔ options ↔ option values ↔ variants ↔ `variant_option_values` pivot ↔ images ↔ translations).
2. Column constants for every entity, colocated in the entity files (ADR-013 pattern from E; the pilot template applies).
3. Migrations → TypeORM migrations IN LARAVEL'S DATE ORDER (cross-module FK deps matter — e.g. media references, tenant composites): products, categories (+nesting/parent), `*_translations` tables (title/slug/description keyed by language_id), options + option values (+translations), variants, pivot, images, category-product pivots, any catalog settings tables. Composite FKs carry `tenant_id` (§4.3); short index names ≤58 chars.
4. Entities: fillable↔assignable semantics don't exist in TypeORM — instead enforce via repository create-inputs (documented per entity); casts (decimal→string, enums, json) mapped; `SlugTrait` via F; tenant scope registration for every store-owned table (§4.4 list — verify each); soft deletes where present.
5. Repository/query methods for scopes Laravel models define (active, visible, by-slug-per-language…) — as named repository methods, since ActiveQuery magic doesn't translate.
6. **DDL parity gate:** `pnpm parity:schema` — the Catalog allow-list entry must shrink to zero (all catalog tables match Laravel byte-for-byte: columns, types, defaults, nullability, FKs, indexes). Any intentional deviation (e.g. TypeORM PK generation differences) goes in the allow-list file with a written reason.
7. Parity specs here are DATA-shape only (no routes): a seed-and-read scratch check that relations resolve (deleted before merge, or kept as harness fixtures): seed one full product graph via the ported demo seeders (step 8).
8. Port Catalog factories→fixture functions (for future vitest phases) + demo/reference seeders (per-loop 12) — including lang-file-driven seeder data (`Modules/Catalog/lang/en/seeder.php` → data files).
9. Commit `feat(api): catalog data layer (entities, migrations, seeders)`; do NOT freeze Catalog yet (freeze happens when Q starts — record that in this file).

## Verification

- Schema gate: catalog tables all matching; laravel date-ordered migration run green on fresh `baxela_nest`.
- Seeded graph reads back correctly through repositories with tenant context set.

## Acceptance criteria

- [ ] 23/23 migrations ported; 27/27 models→entities; relation map documented in ported log.
- [ ] DDL parity for all catalog tables (zero unexplained diffs).
- [ ] Seeders + fixtures run; T/W unblocked.

## Ported log

(executing agent fills this in.)
