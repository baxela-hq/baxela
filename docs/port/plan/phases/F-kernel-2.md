# Phase F — Core kernel II: engine room

Written against MASTER v0.2 (round-1 corrections R1-01/02/03/10/16) · Track: Kernel · Executor: agent · Depends on: E · Parallel with: G (G needs B+D; run both, F first-priority)

## Goal

Port the machinery: QueryService (spatie parity), the **complete tenancy runtime**, token + machine-token infrastructure, BullMQ with the §6.1 tenant lifecycle, scheduler, the §6.6 idempotency contract, slug/language services, storage abstraction, Core reference data + seed framework, and Core's F-owned endpoints (ownership table, MASTER §4.1). After F, the platform is ready for the pilot (H).

Laravel source (read fully before coding): `Modules/Core/app/Http/Middleware/*` (all nine: `NormalizeTenantRequest`, `ResolveTenant`, `ResolvesMachineTenant`, `PermissionMiddleware`, `IdempotencyMiddleware`, `AssignRequestId`, `RequestLogger`, `SetSecurityHeaders`, `TrustProxies`), `Modules/Core/app/{Queue,Operations,Repositories,Rules,Actions,Models,Console}`, `Modules/Core/config/*`, `Modules/Core/database/**`, and **`docs/plans/multi-tenancy.md` §2.1, §3.1–§3.3, §4.3/§4.4, §6.1, §6.5, §6.6, §6.7, §6.12**.

## Steps

1. **QueryService** (`src/core/query/`) — unchanged from v0.1:
   a. Extract the actual param format FIRST: grep `allowedFilters|allowedSorts|allowedIncludes|allowedFields` across all modules + `defaultSort` + custom filter classes in `Core/Filters`; also grep admin/storefront for the query params they send. Write `src/core/query/param-format.md` citing sources.
   b. Implement `QueryService.apply(repo, spec)` over TypeORM: filters (exact operator list from extraction), sorts with `-` desc, field selection if used, pagination + meta in the Laravel paginator shape (E step 8), per-page caps.
   c. Reject-with-error parity: invalid filter/sort fields error exactly like spatie's — extract via harness once G exists; until then replicate from spatie source in vendor/.
2. **Tenancy runtime** (`src/core/tenancy/`) — R1-01/R1-02 corrections; port the two-stage lifecycle + three enforcement mechanisms:
   a. `TenantContext` over E's AsyncLocalStorage: tenant id, mode (`tenant`/`central`/`inactive`), membership; **deterministic reset between requests and between jobs**.
   b. **Stage 1 — `NormalizeTenantRequest` equivalent** (global middleware, before routing): pure transport normalization — lowercase/punycode (IDN→ascii), port + trailing-dot stripping, IP-literal and `*.local` rejection (production mode), extraction of candidate signals (`X-Tenant-Id`, `X-Tenant-Host`, `Host`) into typed request attributes. No DB, no principal, no decisions.
   c. **Stage 2 — `ResolveTenant` equivalent** (first middleware on the matched route): apply the **six-audience grammar** (`admin|user|public|webhook|machine|onboarding` + the two public exceptions `api.notification.webpush.*`/`api.notification.telegram.*`; unclassified/unnamed API routes fail closed — 404 envelope in production, throw in dev) using the route's name; resolve in Laravel's priority order: `X-Tenant-Id` (admin only) → `X-Tenant-Host` (public+user only) → `Host` lookup in `tenant_domains` → fallback host list (§3.3) → 404 `core::errors.tenant_not_found`. **Identification may read the principal** (admin default-membership selection; machine tokens — §3.1) via a **pre-authentication principal resolver** over the token service; authorization NEVER happens here (that's K's `AuthorizeTenantAccess` equivalent, §3.2). Machine resolution: parse bearer, validate against `personal_access_tokens` (hash, not revoked/expired), take tenant from the token row; any token problem fails closed — headers never substitute. `onboarding` = tenant-neutral, MODE_INACTIVE, allowlisted routes only. Webhook audience: `{tenantSlug}` route parameter is authoritative (final wiring of Payment's in X; mechanism here). Set context, emit TenantResolved equivalent, ensure Nest middleware ORDER matches (Stage 1 global; Stage 2 + throttling + guards ordered deterministically).
   d. **Enforcement mechanism 1 — `TenantRepository` base**: every tenant-owned entity's repository extends it; ordinary reads/writes automatically carry the tenant predicate, write-stamp `tenant_id`, throw in `MODE_INACTIVE`, and reject `tenant_id` reassignment on update. Coverage table: each `TenantScopedTrait` behavior → Nest mechanism (reviewed by owner).
   e. **Enforcement mechanism 2 — `tenantScopedQb()` allowlist**: the only sanctioned raw query-builder path for tenant tables; **eslint rule bans direct `Repository`/`EntityManager`/`DataSource`/`createQueryBuilder` access to tenant-owned entities outside it** (port the Laravel architecture-test's fail conditions).
   f. **Enforcement mechanism 3 — database guarantees**: port `tenant_id` immutability **triggers** (`2026_11_27_000001_create_tenant_id_immutability_triggers.php` — loop-generated across all tenant-owned tables; `TenantImmutabilityTriggersTest` asserts coverage) and composite tenant FKs (§4.3) in TypeORM migrations as explicit custom SQL. **No RLS** (locked decision #14).
   g. `CentralOperations` registry: operation id → handler + single authorized caller + mandatory reason; `run()` is the ONLY entry to central mode; concrete operations register in J.
   h. **Concurrent-tenant parity specs** are mandatory in this phase's own verification (two interleaved tenants; context reset between requests).
3. **Token + machine-token infrastructure** (`src/core/auth/`): `personal_access_tokens` entity (DDL-identical), token service (issue: plaintext once + SHA-256 stored; verify; revoke; abilities semantics as used by Auth AND machine tokens), pre-auth principal resolver (2c), `ResolvesMachineTenant` equivalent, guard + decorator scaffolding (flows in K).
4. **Queue — §6.1 lifecycle contract** (`src/core/queue/`): `@nestjs/bullmq` + Redis; `api-worker` compose service; `QUEUE_*` envs. Port `QueueTenantLifecycle` exactly: stamp every payload at dispatch with `{tenant_id, central_operation}` (registered operation id — never a mode grant); on every attempt: push current context onto a **snapshot stack**, deterministically init from payload markers (tenant→MODE_TENANT; none→MODE_INACTIVE; `central_operation` NEVER sets a mode — validate registry membership + job-class allowlist, job must call `CentralOperations.run()` itself), apply the §6.7 store runtime for the initialized tenant, execute, and in `finally` pop+restore exactly the pushed snapshot (sync-driver nested execution must unwind correctly). Deliver the **OQ-8 mapping table**: attempts, backoff (Laravel `--sleep=3` is idle polling, NOT retry backoff), delays, timeouts, failed-job retention (+ the failed-job admin APIs), job batches, after-commit dispatch, tenant context, job identity/duplicate delivery. Verify under BOTH sync execution and a real worker (`api-worker`), like §10 rows 26–29.
5. **Scheduler** (`src/core/scheduler/`): `@nestjs/schedule`; registration table from B's command catalog (registrations per-module).
6. **Idempotency — §6.6 contract** (`src/core/idempotency/`): port the full design, not a stub: composite unique `(tenant_id, principal_key, key)` with NOT-NULL `principal_key` (`user:{id}` / `guest:{sha256(X-Cart-Token)}`); atomic one-statement claim (`INSERT … ON CONFLICT DO NOTHING`) with `claim_token` + `expires_at` **before** execution; fenced reclamation (conditional DELETE with `claim_token` + `expires_at` + **`committed_at IS NULL`** guard, then guarded INSERT); fenced completion UPDATE in the middleware path (never `terminate()`); same-transaction `committed_at` marker helper (throws on 0 rows → rolls business work back); `idempotency_unresolved` 409 for committed-but-responseless claims — **never re-execute**; replay matching scoped by tenant+principal; provider idempotency keys derive from `(tenant_id, principal_key, key)`, never the claim token. `IdempotencyMiddleware` equivalent + the mandatory-participation architecture registry. Verified under concurrency (two racing claims, reclaim-vs-completion race).
7. **Slug & language services** (`src/core/slugs/`): unchanged from v0.1 (SlugTrait equivalent; `LanguageUniquePair` custom validator with update-exemption; `ResolvesLanguagesTrait` pipe).
8. **Storage abstraction** (`src/core/storage/`): unchanged from v0.1 (interface + local driver with Laravel-layout paths; S3-ready).
9. **Core reference data + seed framework:**
   a. Entities: countries, currencies, languages, regions, extensions (+ schema constants; DDL parity).
   b. `src/core/console/`: nest-commander host, `db:seed` + `SEED_ORDER`, reference-vs-demo seeder bases (`SeedsDefaultTenant` equivalent).
   c. Port Core reference seeders from the lang-file datasets.
   d. **F-owned Core endpoints** (ownership table §4.1): reference-data reads, health, **failed-job list/detail/retry/delete admin APIs**, **currency-sync endpoint** — full loop steps 5–13 for these routes only. (Core's transfer endpoints → AD; extension admin endpoints → AH.)
10. **Security middleware:** `SetSecurityHeaders` (security-s3) + `TrustProxies` ports with identical header/proxy semantics; `IdempotencyMiddleware` from step 6; `RequestLogger`/`AssignRequestId` land with E's context (verify, don't duplicate).
11. AGENTS.md updates (tenancy rules, enforcement bans, queue + idempotency contracts) + commit `feat(api): core kernel engine room (query, tenancy, queue, idempotency, seeds)`.

## Verification

- Boots with everything registered; `db:seed Core` green on `baxela_nest`; schema gate (G) clean for reference tables incl. **trigger comparison**.
- Tenancy: concurrent-tenant scratch probes (two tenants interleaved; context reset observable); enforcement lint fires on a deliberately-bad access (removed after proving).
- Queue: a job dispatched under tenant A followed by tenant B (worker) — B never sees A's context; nested sync execution unwinds.
- Idempotency: racing duplicate requests → exactly one execution, second gets replay or 409; reclaimed-claim race → no double effect.

## Acceptance criteria

- [ ] Param-format doc + QueryService; six-audience two-stage middleware; three enforcement mechanisms + DB triggers; coverage tables reviewed by owner.
- [ ] QueueTenantLifecycle + OQ-8 mapping table verified in both execution models.
- [ ] Full §6.6 idempotency contract with concurrency verification.
- [ ] Reference seeders + F-owned endpoints done.

## Handoff notes

H exercises the kernel end-to-end. J wires concrete tenants/memberships/onboarding. K adds authorization + machine-token flows. X consumes webhook-tenant resolution.

## Ported log

(executing agent fills this in.)
