# Phase F — Core kernel II: engine room

Written against MASTER v0.1 · Track: Kernel · Executor: agent · Depends on: E · Parallel with: G (G needs only D; run both, F first-priority)

## Goal

Port the machinery: QueryService (spatie parity), tenancy runtime, token infrastructure, BullMQ, scheduler, idempotency, slug/language services, storage abstraction, Core reference data + seed framework, Core's own remaining endpoints. After F, the platform is ready for the pilot (H).

Laravel source: `Modules/Core/app/{Http/Middleware,Filters,Queue,Operations,Repositories,Rules,Actions,Models,Console}`, `Modules/Core/config/*`, `config/{queue,sanctum-adjacent,tenancy-related}` files, `Modules/Core/database/{migrations,seeders,factories}`, `docs/plans/multi-tenancy.md` §4.4/§6.7.2/§7.

## Steps

1. **QueryService** (`src/core/query/`) — the contract-critical piece:
   a. Extract the actual param format FIRST: grep `allowedFilters|allowedSorts|allowedIncludes|allowedFields` across all modules + `defaultSort` + any custom filter classes in `Core/Filters`; also grep admin/storefront for the query params they send (`filter[`, `sort`, `page`, `per_page`/`perPage`, `-` desc prefix…). Write `src/core/query/param-format.md` citing sources.
   b. Implement `QueryService.apply(repo, spec)` over TypeORM: filters (operators used today — exact list from extraction), sorts with `-` desc, field selection if used, pagination + meta in the Laravel paginator shape (E step 8). Include per-page caps and any module-specific defaults found.
   c. Reject-with-error parity: invalid filter/sort fields error exactly like spatie's (`Unknown requested filter` message + status) — extract from a real Laravel response via the harness once G exists; until then replicate from spatie source in vendor/.
2. **Tenancy runtime** (`src/core/tenancy/`):
   a. `TenantContext` (over E's RequestContext): current tenant id, mode (tenant/central/`MODE_INACTIVE`), membership if resolved.
   b. **Fail-closed global scope:** TypeORM-level enforcement — a repository base class (`TenantRepository`) + entity subscriber that (i) filters reads by current tenant on store-owned entities, (ii) stamps `tenant_id` on writes, (iii) throws in `MODE_INACTIVE`, (iv) makes `tenant_id` immutable on update. Document precisely how each Laravel behavior (`TenantScopedTrait`) maps; keep a coverage table trait-behavior → Nest mechanism.
   c. `TenantQueryScope` allowlist equivalent for raw query-builder chains: an explicit wrapper (`tenantScopedQb()` registered chains) — choose mechanism (repository method + eslint rule banning raw `createQueryBuilder` on tenant tables outside it) and document; port the Laravel architecture-test's fail conditions into the AGENTS.md rule.
   d. `CentralOperations` registry: port registry shape (operation class → handler + single authorized caller + mandatory reason). Concrete operations register in J.
   e. Middleware: host resolution (`X-Tenant-Host` for public/user, never `X-Forwarded-Host`), admin selection (`X-Tenant-Id` + membership enforcement). Final wiring lands in J (needs membership tables) — here: middleware interfaces + DI tokens + tests-by-boot.
3. **Token infrastructure** (`src/core/auth/`): `personal_access_tokens` entity (schema-constant port, DDL-identical), token service: issue (plaintext shown once, SHA-256 stored — match Sanctum's scheme), verify, revoke, abilities column semantics as used by Auth (inventory via grep `createToken(` abilities args). Guard + decorator scaffolding (actual auth flows in K).
4. **Queue** (`src/core/queue/`): `@nestjs/bullmq` + Redis (compose `redis`); queue naming conventions (`{module}.{queue}`); base processor with Laravel-parity semantics per ADR-007/OQ-8 mapping table (attempts=3 default, backoff, delayed, exponential — write the table, flag deltas from `queue:work --tries=3 --sleep=3`); compose service `api-worker`. Add `QUEUE_*` envs.
5. **Scheduler** (`src/core/scheduler/`): `@nestjs/schedule`; port the Kernel schedule inventory from B's command catalog as a registration table (registrations themselves happen per-module).
6. **Idempotency** (`src/core/idempotency/`): port `core_idempotency_keys` + claim/release/TTL semantics exactly (read the Core action/service; replicate statuses; used heavily by X).
7. **Slug & language services** (`src/core/slugs/`): `SlugTrait` equivalent (slugify rules identical — extract the Laravel slugifier's charset/transform), `LanguageUniquePair` equivalent as a class-validator custom decorator taking (table, column, languageMap, ignoredId); `ResolvesLanguagesTrait` equivalent as a pipe/transformer mapping `translations.*.language` codes → ids (errors on unknown code with the same message shape).
8. **Storage abstraction** (`src/core/storage/`): interface (put/get/delete/exists/url), local-disk driver mirroring Laravel disk layout for media parity (paths from `config/filesystems`); S3-ready interface only.
9. **Core reference data + seed framework:**
   a. Entities: countries, currencies, languages, regions, extensions (+ their schema constants; DDL parity vs Laravel migrations).
   b. `src/core/console/`: nest-commander host app, `db:seed` command with `SEED_ORDER` array (matches the canonical dev reseed order in `apps/backend/AGENTS.md`), reference-vs-demo seeder base classes (upsert/`SeedsDefaultTenant` equivalents).
   c. Port Core reference seeders (countries/currencies/languages/regions) reading the same lang-file datasets (`Modules/Core/lang/en/*seeder*` → `src/core/seeders/data/`).
   d. Core's remaining endpoints from B's route inventory for Core (reference-data reads, health-ish, any admin reference endpoints) — full loop steps 5–13 for those routes only.
10. **Security headers middleware** port (from security-s3 plan): same header set/csp as Laravel middleware order.
11. AGENTS.md updates (tenancy rules for Nest, storage, queue conventions) + commit `feat(api): core kernel engine room (query, tenancy, tokens, queue, seeds)`.

## Verification

- App boots with everything registered; `db:seed Core` populates reference tables in `baxela_nest`; DDL diff vs Laravel DB clean for reference tables (schema-diff script arrives in G — until then a manual `\d` comparison table in the ported log).
- QueryService: a scratch probe route (deleted pre-merge) applying a filter/sort/page spec against the languages table returns spatie-shaped output — then verified against Laravel by G's first specs.

## Acceptance criteria

- [ ] Param-format extraction doc + QueryService with exact operator list.
- [ ] Tenancy coverage table (every TenantScopedTrait behavior mapped) reviewed by owner.
- [ ] Token, queue, idempotency, slug/language, storage services in place.
- [ ] Core reference seeders run; SEED_ORDER skeleton committed.

## Handoff notes

H (pilot) exercises the whole kernel end-to-end. J finalizes tenancy middleware wiring. K builds auth flows on token infra.

## Ported log

(executing agent fills this in.)
