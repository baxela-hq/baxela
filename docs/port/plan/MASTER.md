# Baxela Backend Port Plan — Laravel → NestJS

**Version:** 1.2 (Phase H loop amendments ratified) · **Date:** 2026-12-10 · **Status:** v1.0 approved by review round 4 (9.5/10, commit 1d079d08); v1.1 = owner structure decisions; v1.2 = Phase H pilot loop amendments, owner-ratified 2026-12-10 (evidence: pilot-calibration.md + H's senior-review addendum). **Execution authorized by owner 2026-12-07; all phases agent-executed** (decision #8 amended). Progress: **B done** (`port/b-inventory` @ d2b35508 — note: live tree has a new `Carousel` module, owner phase decision pending) · **C done** (`port/c-workspace` @ 4000fa5c..d13beb7c, off main) · **D done** (`port/d-foundation` @ b1380148+f35bee40, stacked on C — foundation verified; 2026-stack caveats in D's ported log) · **E done** (`port/e-kernel-1` @ 9f9d7619, stacked on D — kernel contract layer; all 81 contract events; envelope verified byte-parity; see E's ported log) · **F done** (`port/f-kernel-2` @ 20455089, stacked on E — engine room: tenancy runtime verified concurrent-isolated + real-worker queue lifecycle + idempotency race/fence; see F's ported log) · **G done** (`port/g-parity` @ 6d8097fc, off F — golden-master harness + expanded DDL schema gate; bootstrap PASS 7 · DIFF 1 (surfaced health-route drift) · SKIPPED 16; schema gate passes; see G's ported log) · **H done** (`port/h-contact` @ 3d7e781b, off G — Contact pilot: fully ported + frozen, public parity matrix green (workspace PASS 15 · DIFF 0 · SKIPPED 27), Contact DDL matching; kernel + loop calibrations in `docs/port/plan/pilot-calibration.md`; **loop amendments ratified 2026-12-10 → MASTER v1.2**) · **I done** (`port/i-contracts` @ 961a1187, **merged to main** (fast-forward) — `@baxela/contracts` generated from the Nest swagger + drift alarm wired into turbo build; Laravel Scramble OpenAPI baseline + `parity:openapi-diff` (473 laravel ops / 21 nest ops, **0 blockers**, 453 accepted-missing); senior review re-expired the transfer-`data/*` entries to AD (amendment #13) and enabled the @nestjs/swagger CLI plugin so validators drive contract types; see I's ported log + senior-review addendum) · **J done** (`port/j-tenant` @ 1884268c, **merged to main** (fast-forward), frozen @ 961a1187 — full Tenant module: 5 tables DDL-parity, real TenantGateway + StoreSelectionGateway + identification, all 19 admin routes + onboarding + 8 CentralOperations + domain verification + provisioning; parity PASS 18 · DIFF 0 · SKIPPED 47 (20 auth'd specs staged `requiresPhase: K`); openapi-diff 0 blockers / 433 (nest ops 41); AccessGateway seam + dev stand-in for K; row locks / provisioning transaction / unique-slug 422 deferred to K — see J's ported log + two senior-review addenda) · **K partial** (`port/k-auth` @ 1e29322a, **merged to main** (fast-forward `1884268c → 1e29322a`), frozen @ 1884268c — loop 0 (inventory drift found: Auth grew to 7600 LOC/41 routes vs the phase file) + **auth DDL + RBAC runtime**: all 11 tables byte DDL parity (6 RBAC + otp/lockout/social/2FA/devices) with entities (installation-level), the **real `AccessGateway`** registered (dev stand-in deleted; spatie wildcard algorithm ported + self-caught fail-open defect fixed; review fixed userCan catch-all + 404 envelope parity), `bcryptjs` added; schema gate allow-list −11, parity:check 18/0/47/0; guards, §3.2 authorization, machine tokens, 41 routes, all flows, R2-05 sweep, J-leftovers a–h await K-completion pass 2; see K's ported log + three review addenda) · **K-completion pass 2** (`port/k-auth` @ d8e02546, **merged to main** (fast-forward) — guard stack (token → permission/§3.2 → machine, raw-401 machine filter) + sign-in/sign-out/me + S.4 DB-row lockout + `preAuthPrincipal` + Auth/Tenant seeders + harness auth minting; **R2-05 sweep: 14 specs unskipped**, `parity:check` 32/0/33/0; `parity:openapi-diff` 0/430 (nest ops 44); contracts `9ac1240c`; senior review verified every guard/flow against source, fixed the H contact admin-list defect (mapper + PRIMARY id-desc order — specs stay gated on fixture parity) and restored the missing sign-in event dispatch (`UserSignedInEvent`/`NewDeviceSignInEvent`); 2FA sign-in branch fails **CLOSED**; 2FA/OTP/reset/Google/SSO flows, sessions + permission/role CRUD, the remaining 37 routes, machine endpoints, RBAC CASL factories, leftovers d/e/g and the full sweep remain — see K's ported log + four review addenda) · **K-completion pass 3** (`port/k-auth` @ 09c0b2fa, **not merged** — machine-token CRUD (3 routes) + a proven dev-only machine-guard probe (raw 401 on inactive owner; 403 on wrong ability; 404 expired/wildcard/user-token; `AuthTokenGuard` extended to the `machine` audience + Sanctum ability check); nest ops 44→48; gates green (parity 33/0/33/0, openapi 0/427, contracts 06efb108, build 4/4); 2FA still fails closed; 2FA/OTP/reset/Google/SSO, sessions/permission-role CRUD, 34 routes, CASL factories, leftovers d/e/g + the sweep remain; see K's ported log) · **K-completion pass 3 reviewed + merged** (`port/k-auth` @ c560a0ed, fast-forward to main — machine-token CRUD (3 routes, ops 48; `Rule::exists`→422, un-scoped list verbatim, revoke 404/204) + **guard chain proven on a dev-only machine probe** (raw-401/403/404 matrix reproduced live by review); **oracle defect confirmed live by review**: `GET auth/admin/machine-tokens` **500s on Laravel/Postgres** (array-binding `whereIn` in `ListMachineTokensController`) — owner decision pending under §12; review addendum found zero behavioral defects) · **K-completion pass 4 next** (2FA/OTP/reset/Google/SSO/sessions/CRUD/34 routes/CASL/leftovers d-e-g/sweep; owner line-reviews).
**Inputs:** `docs/port/HANDOFF.md` (prior research session), fresh codebase measurement of 2026-12-05, four scoping answers from the owner (verification, scope, Builder placement, doc layout), round-1 review findings R1-01..R1-17 (verified against Laravel source + `docs/plans/multi-tenancy.md` rev 4.10 before incorporation).
**Companion:** `docs/port/plan/phases/` — one self-contained file per phase. Phase files are the executable units handed to agents.

---

## 1. Versioning & review protocol

- This plan is versioned as `vMAJOR.MINOR`. Until approved: **0.x**, one bump per review round. `v1.0` = approved execution baseline. After approval, structural changes bump MINOR with a changelog entry; completed phases get a ✅ in the index (§9) and a ported-log note in their file.
- Every phase file records which MASTER version it was written against. When MASTER bumps, phase files are updated only where the change affects them (review round decides which).
- **For the review agent:** each review round should (a) check the phase index & dependency DAG against the measured import graph (§6) and Laravel reality, (b) hunt for Laravel features with no owning phase (routes, jobs, listeners, commands, config, middleware), (c) challenge step executability — can an agent with only the phase file + repo do this without guessing?, (d) review open questions (§14) and resolve or keep them, (e) bump the version and append a changelog line. Owner makes final calls on open questions.

### Changelog

| Version | Date | Change |
|---|---|---|
| 1.1 | 2026-12-07 | Owner structure decisions (pre-H, ADR-013/014): schema const objects colocate with their entity files (separate `schemas/` dir removed; `module.ts` metadata at module root); DTOs stay separate from entities (API shape ≠ persistence shape); `transformers/` renamed `mappers/` (plain functions + response interfaces — the `RES_*` home; avoids class-transformer confusion); `actions/` naming retained for 1:1 port mapping. Loop step 2/9 and §4 tree/conventions updated. No dependency or ownership changes. |
| 1.0 | 2026-12-06 | Promotion per round-4 approval (9.5/10 at 1d079d08): six round-3-revised phase headers reconciled (E, Q, S, T, U, Y → v1.0); MASTER status = approved execution baseline. Implementation gated on owner authorization (10/10 rule). |
| 1.2 | 2026-12-10 | Phase H pilot loop amendments ratified by owner: module migrations own their tenant triggers; canonical enum CHECK form; `provideTenantRepository` DI; JS-assigned base timestamps; numeric `tenant_id` compare; Laravel-message DTOs with `stopAtFirstError`; `generatedIds` normalizer + oracle-mutation guidance for create specs; module-migration CLI glob; module-seeder lint carve-out; partial filters case-sensitive `LIKE`; deterministic seeder iteration; transfer participant vs `data/*` endpoints staged `requiresPhase: AD`; inventory excludes abstract action bases. Evidence: `pilot-calibration.md`, H ported log + senior-review addendum. |
| 0.4 | 2026-12-06 | Round-3 corrections (5 findings): V/W phase-file dependencies aligned to the S₁ milestone (R3-01); gateway provider-resolution mechanism made concrete in E — Core `GatewayRegistry` + registration + composition-root resolution + startup exactly-one validation + proof tests (R3-02); Q's goal wording aligned with the separate Catalog transfer step (R3-03); MASTER §7 Bruno scope name + stale v0.2 footer fixed (R3-04); S₁ release record artifact defined in S (R3-05). |
| 0.3 | 2026-12-06 | Round-2 corrections (9 findings): architecture tree purged of "scope subscriber" + six-audience controller dirs (§4); `S-contract-ready` milestone formalized — T/U/V/W gate on the approved checkout contract, not completed S; S/V dependencies corrected (+Q for CatalogGateway); pre-transaction vs transaction-bound checkout phases documented (S) incl. Catalog/Core gateways and the savepoint note; explicit `CheckoutTransactionContext` propagation API (S/Y); fail-closed default gateway adapters (E/S); Transfer participant step added to loop §5 + every participant phase (H,L,N,O,T,U,V,W,X,Y,Q,AB); Catalog's separate pre-standard transfer implementation respected (Q); `requiresPhase` capability registry + global sweep (G/K/AO); OpenAPI comparison dimensions expanded (I/OQ-12); AE no-op branch reconciled with tenant-policy testing; stale v0.1 headers + A-ADR/H/AO anachronisms fixed. |
| 0.2 | 2026-12-06 | Round-1 corrections (all 17 findings verified against source first): six-audience grammar + two-stage tenancy middleware (F/J/K); tri-mechanism tenant enforcement + no-RLS decision (F); queue tenant snapshot/init/restore lifecycle + crash-safe idempotency contract (F); DDL parity expanded to triggers/CHECKs/partial-index predicates/sequences/enum types (G/F); `requiresPhase` skip/unskip rule for protected-route specs (§5 step 14, H..R); checkout stays in Cart over the existing Core gateway contracts with integer minor units + shared transaction (S/Y); invoices/credit-notes ported in Y (Chromium renderer behind `DocumentRendererInterface`); customer profiles/addresses are global, not tenant-scoped (L); Media object-locks/generations/deletion-intents/fencing (M); Telegram channel (Z); machine API + machine tokens (AA/K/F); Transfer participant inventory + correct doc path (B/AD); fail-closed search tenant filter (AE); DAG/index reconciliation + final order AI→AH (§6/§9); OQ dispositions (§14); Node 24 (§8). |
| 0.1 | 2026-12-05 | First full draft: 41 phases (A–AO), fresh measurements, locked decisions from handoff + owner answers. |

---

## 2. Locked decisions (do not re-litigate)

From `docs/port/HANDOFF.md` (carried forward):

1. **Destination is NestJS/TypeScript.** No PHP→Go/Rust exit ramps. Port first, public announcement after.
2. **Big-bang port on a branch; no strangler routing.** Nothing is deployed. Laravel and NestJS coexist in dev; admin/storefront keep hitting Laravel until the single cutover (Phase AO).
3. **Per-module freeze:** once a module's port phase starts, that Laravel module receives no new features. Urgent bug fixes are applied to both sides in the same change (see §12).
4. **ORM: TypeORM, data-mapper style** (entities + repositories, not ActiveRecord). Validation: class-validator/class-transformer DTOs. RBAC: @casl/ability over the existing spatie-style permission tables. Queue: BullMQ on Redis (replacing Laravel's database queue). Websockets: @nestjs/websockets + socket.io. Docs: @nestjs/swagger. CLI: nest-commander. Faker: @faker-js/faker.
5. **spatie/laravel-query-builder is replaced by a custom ~300 LOC query service** — contract-critical, param format must match byte-for-byte (Phase F).
6. **Contracts package:** `packages/contracts` generated from the NestJS swagger export via openapi-typescript; drift alarm is a local script (no CI exists — local verification only, per standing rule until a server is deployed).
7. **Extensions re-bet on TS/npm** (install lifecycle wraps `pnpm add --ignore-scripts`, restart-to-activate, rollback discipline). Extension system ports LAST among backend features (Phase AH). Marketplace npm facade is post-launch, out of scope.
8. **~~Owner hand-writes the initial app~~ (AMENDED 2026-12-07):** the owner originally reserved Phases C–D as hand-written learning phases. By explicit instruction ("implement all of phases by yourself"), **all phases are agent-executed**; D's exit interview is dropped. The learning goal is deferred to the owner's own study alongside the port.
9. Seeders port as `@Injectable()` classes run by one `db:seed` nest-commander command with an explicit `SEED_ORDER`; reference seeds (upsert, prod-safe, per-tenant) are split from demo seeds (dev-only).

From this session (owner answers, 2026-12-05):

10. **No test-suite writing during the port.** Correctness during the port is verified by the **parity harness** (golden-master: record Laravel responses, replay against NestJS, diff) plus typecheck/lint/build and Bruno smoke runs. The real vitest suites are written AFTER the port in dedicated phases (AL–AN).
11. **Scope includes contracts wiring:** admin and storefront are rewired to consume generated types (Phases AJ/AK), replacing ~580 hand-mirrored types.
12. **Builder module ports LAST** (Phase AI), after the template builder is feature-complete in Laravel; its phase is re-sized then.
13. **Doc layout:** this MASTER + one file per phase under `docs/port/plan/phases/`.

Added in round 1 (each verified against `docs/plans/multi-tenancy.md` rev 4.10 — the approved architecture — and the Laravel source; ◆ = owner should explicitly confirm):

14. **Tenancy enforcement is three mechanisms, not one** (Phase F): mandatory `TenantRepository` base for tenant-owned entities; `tenantScopedQb()` allowlisted wrapper for query-builder paths — direct `Repository`/`EntityManager`/`DataSource` access to tenant tables is banned by lint rule; write-stamping + `tenant_id` immutability enforced **in the database** (ported triggers + composite FKs), not only in app code. Concurrent-tenant specs are mandatory. ◆ **No PostgreSQL RLS in this port** — Laravel ships none; parity means matching its app-scope + trigger model. RLS is a possible post-cutover hardening project with its own plan.
15. **Six-audience grammar** — route names carry `admin|user|public|webhook|machine|onboarding` as the third segment (`ResolveTenant`); two declared public exceptions (`api.notification.webpush.*`, `api.notification.telegram.*`); unclassified/unnamed API routes fail closed (404 envelope in production). `onboarding` is tenant-neutral (MODE_INACTIVE throughout, allowlisted routes only). Ported verbatim in F/J.
16. **Checkout is owned by the Cart module** — Laravel's `CheckoutAction` lives in `Modules/Cart/app/Actions/User/Cart/`, and the route in Cart's `user.php`. There is **no new "TotalsPipeline" abstraction**: S ports the existing orchestration over the Core gateway contracts (`RefreshesCartPrices`, `CartSubtotal`, `Discount/Tax/Shipping/PricingMode/Inventory/Order/User` gateway interfaces), integer-minor-unit arithmetic, and one shared TypeORM transaction.
17. **Invoices and credit notes port in Phase Y** — they are live, user-facing functionality (issue/void/retry/download; immutable document snapshots; generation claims; failed-generation states; per-tenant artifact storage; SHA-256 checksums; template versioning — `docs/plans/multi-tenancy.md` §6.9). ◆ Renderer behind `DocumentRendererInterface`, replacement engine = headless Chromium (Playwright) — closest to today's HTML→mPDF model incl. RTL documents.
18. **Runtime: Node 24 LTS** (supported into April 2028; Node 22 EOLs April 2027 — too short a runway for this port; Node 26 enters LTS only in late 2027). Validate NestJS 11 + sharp + Playwright on 24 during Phase C.

---

## 3. Ground-truth measurements (2026-12-05)

Produced by `scripts/port-inventory.sh` (committed in Phase B; re-run it at every phase start — Laravel keeps moving until freeze).

| Module | Prod LOC | Test LOC | Ctrl | Actions | Models | Migrations | Requests | Routes | Static imports (→) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Core | 19,477 | 7,722 | 30 | 23 | 15 | 11 | 7 | 26 | Order ⚠ |
| Catalog | 19,081 | 4,301 | 74 | 82 | 27 | 23 | 18 | 74 | Core |
| Auth | 7,270 | 3,869 | 39 | 37 | 8 | 7 | 10 | 39 | Audit, Core |
| Order | 6,928 | 2,663 | 33 | 29 | 8 | 8 | 6 | 31 | Auth, Core, Payment |
| Notification | 6,735 | 2,268 | 23 | 21 | 4 | 4 | 4 | 23 | Core |
| Payment | 6,092 | 7,251 | 17 | 14 | 4 | 4 | 6 | 17 | Core |
| Content | 6,433 | 2,859 | 39 | 47 | 11 | 11 | 7 | 39 | Core |
| Media | 3,938 | 1,727 | 8 | 13 | 2 | 4 | 4 | 8 | Core |
| Tenant | 3,591 | 3,869 | 20 | 18 | 5 | 6 | 5 | 20 | Core |
| Builder | 3,502 | 2,654 | 10 | 7 | 3 | 2 | 0 | 9 | Catalog, Content, Core, Discount, Media |
| Shipping | 3,449 | 533 | 25 | 21 | 5 | 6 | 5 | 25 | Core |
| Discount | 2,878 | 1,040 | 14 | 10 | 3 | 5 | 2 | 14 | Catalog, Core |
| Webhooks | 2,744 | 454 | 15 | 7 | 3 | 3 | 1 | 14 | Catalog, Core, Order |
| Cart | 2,655 | 1,828 | 13 | 15 | 2 | 2 | 7 | 13 | Core |
| Menu | 2,519 | 267 | 16 | 15 | 4 | 4 | 2 | 16 | Core |
| Setting | 2,440 | 1,003 | 7 | 3 | 2 | 1 | 1 | 7 | Core |
| Tax | 2,290 | 1,062 | 14 | 10 | 2 | 2 | 2 | 14 | Core |
| Support | 1,979 | 406 | 14 | 12 | 3 | 2 | 5 | 14 | Core |
| User | 1,955 | 576 | 14 | 12 | 4 | 3 | 3 | 14 | Core |
| Contact | 1,408 | 357 | 13 | 11 | 2 | 2 | 4 | 13 | Core |
| Inventory | 1,058 | 445 | 9 | 6 | 1 | 1 | 1 | 9 | Catalog, Core |
| Audit | 715 | 170 | 2 | 3 | 1 | 1 | 0 | 2 | Auth, Core, Webhooks |
| Transfer | 518 | 169 | 3 | 3 | 0 | 0 | 0 | 3 | Core |
| **Total** | **≈109.7k** | ≈46k | 438 | 399+ | 120 | 105+ | ~110 | 444 | — |

Notes (updated in round 1):
- ⚠ **Core imports Order** somewhere (investigate in Phase B; during the port this edge must be inverted through a Core event/gateway contract — Core ports before Order).
- Auth ↔ Audit is a cycle in static imports; phases K/AC resolve it via contracts/listeners the same way Laravel does.
- Route count ≈ 444 across `routes/api/{public,user,admin,webhook,machine,onboarding}.php` — six audiences (Webhooks has `machine.php`; Tenant has `onboarding.php`). Audience split per module is extracted in Phase B.
- Core ships more middleware than the v0.1 plan described: `NormalizeTenantRequest`, `ResolveTenant`, `ResolvesMachineTenant`, `PermissionMiddleware`, `IdempotencyMiddleware`, `AssignRequestId`, `RequestLogger`, `SetSecurityHeaders`, `TrustProxies` — all owned in E/F per the ownership table (§4.1).
- Payment webhook routes resolve the tenant from the `{tenantSlug}` route parameter — it is the authoritative Stage-2 signal on that audience; tenant headers are ignored there (Phase X).
- Webhooks module = 15 controllers but **14 routes** (incl. the 4 machine-API routes); B confirms counts.
- Dev infra (root `docker-compose.yml`): `app` (php-fpm), `queue` (Laravel db-queue), `reverb`, `web` (nginx), `admin`, `storefront`, `postgres`, `redis`, `mail`, `search` (Meilisearch). Both frontends use `laravel-echo` (matters for Phase AG).
- Root `contracts/` directory = canonical **template-builder** contracts (bindings, blocks, fixtures, rich-text.json), bind-mounted into the Laravel container. Unrelated to `packages/contracts` (§14, OQ-2).
- No `config/scout.php` found on 2026-12-05 — search integration reality is audited first in Phase AE (multi-tenancy §6.8 specifies a shared Meilisearch index with mandatory `tenant_id` filtering regardless).

---

## 4. Target architecture (apps/api)

NestJS modular monolith mirroring the Laravel module layout 1:1, so every port is a mechanical translation and code review stays local:

```
apps/api/src/
  main.ts  app.module.ts
  core/                          # port of Modules/Core (kernel)
    errors/                      #   BaseException, error-code registry, exception filter, lang fallback
    http/                        #   base controller, envelope/transform helpers, pagination
    query/                       #   QueryService (spatie/query-builder parity)
    tenancy/                     #   TenantContext (AsyncLocalStorage); TenantRepository base + tenantScopedQb() allowlist + lint boundary (READ scoping lives HERE, not in a subscriber); DB triggers/FKs; CentralOperations registry
    auth/                        #   token service (personal_access_tokens), guards, permission middleware, CASL factory
    events/                      #   event-emitter setup, typed contract events (port of Core\Contracts\Events)
    gateways/                    #   TS interfaces + DI tokens (port of Core\Contracts\Gateways)
    queue/  scheduler/  idempotency/  storage/  i18n/  slugs/
    entities/                    #   shared/reference entities (countries, currencies, languages, regions, extensions)
    console/                     #   nest-commander host, db:seed, SEED_ORDER
  modules/<module>/              # one Nest module per Laravel module, same lower-kebab name
    module.ts                    #   NAME, NAME_LOWER, DB_PREFIX, ROUTE_PREFIX (port of Schemas\Module.php)
    entities/                    #   TypeORM entities, each exporting its table/column const object (port of Schemas\{Entity}Schema)
    migrations/                  #   TypeORM migrations (DDL parity)
    dto/                         #   request DTOs (class-validator), one per entity, shared create/update — API shape, separate from entities by design
    actions/                     #   injectable action classes (single handle()) — port of Actions/*
    controllers/{admin,public,user,webhook,machine,onboarding}/   # six audiences; most modules use a subset
    mappers/                     #   response mappers: plain functions + response interfaces (the RES_* home; port of Transformers/*Resource)
    events/  jobs/  listeners/
    gateways/                    #   implementations of core gateway interfaces
    seeders/                     #   reference/ and demo/ split
    exceptions/                  #   error codes enum + module exceptions + lang/errors messages
    <module>.module.ts
packages/contracts/              # generated API types (Phase I)
packages/parity/                 # golden-master harness (Phase G)
```

Conventions carried over from `apps/backend/AGENTS.md` (binding for all phases):

- **Column constants everywhere, colocated with entities (ADR-013)** — never hardcode table/column names; each entity file exports its const object (port of `Schemas\{Entity}Schema`) next to the entity class; `module.ts` holds NAME/DB_PREFIX/ROUTE_PREFIX; shared traits (`PkAndTimestampsTrait`, `SoftDeleteTrait`, …) become spreadable base const objects in core. DTOs remain separate files — the API payload shape is not the persistence shape.
- **Audience directories** under controllers (and actions/mappers/dto) follow the six-audience grammar of `ResolveTenant`: `admin/ public/ user/ webhook/ machine/ onboarding/` (most modules use only the first four; Webhooks owns `machine`, Tenant owns `onboarding`). Webhook routes never require auth — each driver verifies its own signature, and Payment webhooks resolve the tenant from `{tenantSlug}`; machine routes authenticate via machine tokens (`EnsureMachineToken` equivalent, abilities + rate limits); onboarding is tenant-neutral (MODE_INACTIVE) and allowlisted. Unclassified/unnamed API routes fail closed.
- **Thin controllers → Actions.** Controllers inject an action + DTO-validate + return a mapped response. Business logic lives in action classes with one `handle()`. Multi-table writes use transactions with `report(e)`-equivalent logging before re-throwing a module exception.
- **One DTO per entity** shared by create and update; create-vs-update distinguished by route `id` param (used by the slug-unique validator). **The `sometimes` rule stays forbidden:** every request key is always present, values may be `null`.
- **Error envelope:** module error-code enums (`module.entity.failure` dotted codes), exceptions carrying `{code, httpStatus, meta, isSafe}`, one global exception filter rendering the exact Laravel JSON envelope; messages resolve from module `lang/errors` maps with `core.errors.500` fallback when `isSafe = false`.
- **Route identity:** paths (`/api/v1/{module-prefix}/...`) and Laravel route names (`{module}.{area}.{entity}.{action}`) are preserved byte-for-byte; the permission middleware derives the required permission from the route name exactly as today (super-admin bypass included).
- **Cross-module rules:** no reaching into another module's entities/tables; cross-module needs go through `core/gateways` interfaces or contract events. Schemas are module-internal (Core exporters excepted). Tenancy classification table (§4.4 of `docs/plans/multi-tenancy.md`) is the source of truth for which tables are tenant-scoped.
- **Naming strategy:** TypeORM `SnakeNamingStrategy`; column/index/constraint names must match Laravel DDL exactly; composite index names ≤ 58 chars (explicit short names).
- **Money/decimals:** commerce arithmetic uses **integer minor units** (Laravel's cart/order math) for calculations and decimal strings at the API boundary (never JS floats) — parity harness would catch drift anyway.

### 4.1 Core ownership table (round 1)

Every Core responsibility has exactly one owning phase — executing agents check this table before adding anything to `core/`:

| Core responsibility (Laravel) | Owner |
|---|---|
| Errors, envelope, column-const colocation convention, base entities, request context, event bus + contract events, gateway interfaces + GatewayRegistry, pagination, mapper base, `AssignRequestId`, `RequestLogger` | E |
| QueryService, tenancy runtime (both middleware stages + machine/onboarding grammar + context reset), token + machine-token infra, guards, BullMQ lifecycle (§6.1), idempotency (§6.6), scheduler, slugs/language, storage, reference data + seed framework, `SetSecurityHeaders`, `TrustProxies`, failed-job admin APIs, currency-sync endpoint | F |
| Security headers implementation detail | F (declared in E's conventions) |
| Sentry/observability bootstrap (env-gated) | D (wiring), E (envelope integration) |
| Tenant module tables/gateway/provisioning/`onboarding` routes | J |
| Reference-data reads + health endpoints | F |
| Core transfer participant + Core data export/import endpoints | AD |
| Extension runtime + extension admin endpoints | AH |
| All artisan commands + schedule registrations | AF (commands land incrementally per module phase; AF is the closure pass) |
| Contact-module-shaped pilot of everything above | H (no Core ownership; consumes) |

---

## 5. The per-module port loop (spine of every module phase)

Defined once here; module phases reference the steps by number and add module-specific detail. Phase H (Contact pilot) validates and may amend this loop (amendments bump MASTER MINOR).

0. **Pre-flight:** re-run `scripts/port-inventory.sh` for this module; diff against the phase file's recorded numbers; list drift; re-read this phase file + the module's Laravel source tree.
1. **Read the module end-to-end** in this order: `Schemas/` → `database/migrations` → `app/Models` → `app/Http/Requests` → `app/Actions` → `app/Http/Controllers` → `app/Transformers` → events/jobs/listeners → `app/Gateways` → `routes/api/*.php` → `lang/en/*` → `config/config.php` → `database/seeders` → `tests/` (read-only, as spec material).
2. **Column constants** → colocated in each entity file (`modules/<m>/entities/`), with `module.ts` metadata at the module root.
3. **Migrations → TypeORM entities + migrations.** DDL parity is mandatory (same tables, columns, types, defaults, FKs incl. composite `tenant_id` FKs, short index names). Schema-diff gate vs the Laravel dev DB (§10). *(v1.2)* A migration that creates a store-owned table also creates its `${table}_tenant_immutable` trigger (the kernel trigger migration sorts first and cannot see later tables); `enum()` columns use Laravel's canonical CHECK form `col = ANY (ARRAY[…]::varchar[])` verbatim — `::text[]` variants render differently and fail the gate.
4. **Models → entities** (+ relations, casts, scopes), tenant-scope registration for store-owned tables, soft deletes; repositories only where Laravel had `Repositories/`. *(v1.2)* Repositories extend `TenantRepository` and wire via `provideTenantRepository(Repo, Entity)` (modules never import `DataSource`); `BaseEntity` assigns timestamps in its `@BeforeInsert/@BeforeUpdate` listeners (Laravel columns have no DB default); `TenantRepository.save` compares `tenant_id` numerically (read-back bigint is a string).
5. **Requests → DTOs** (class-validator; fixed-shape rule; language-map pipe for `translations.*.language` codes→ids). *(v1.2)* Every decorator carries Laravel's exact message string; the global `stopAtFirstError` reproduces Laravel's one-message-per-field envelopes; decorator order emulates Laravel's rule order (class-validator skips undefined, so `required`-style checks come last).
6. **Errors:** port `ErrorCodeEnum`, exception classes, `lang/en/errors.php` → `exceptions/lang`.
7. **Actions → action services** (single `handle()`; transactions; module exceptions).
8. **Controllers** (thin; audience dirs; identical paths, names, status codes).
9. **Transformers → mappers**: plain functions + response interfaces (`modules/<m>/mappers/`) producing byte-identical JSON shapes (incl. wrapping/null semantics).
10. **Events/jobs/listeners:** contract events typed in `core/events`; module events + BullMQ jobs; listeners registered on the event bus.
11. **Gateways:** implement core gateway interfaces for this module's exported reads. **11b. Transfer participant (R2-04):** if B's transfer catalog lists a participant for this module, it ports in THIS phase (before freeze) — AD only orchestrates; it cannot add participants to frozen modules. Catalog is the exception: its transfer surface is a separate pre-standard implementation (`catalog/admin/data/*`), ported as-is in Q, not folded into the standard registry.
12. **Seeders:** reference vs demo split; register in `SEED_ORDER`.
13. **Routes:** mount with identical prefixes/middleware; record route-name ↔ permission mapping.
14. **Parity:** author harness specs for every route family; record (Laravel) → replay (Nest) → diff until clean (normalized fields only). *(v1.2)* Create-route responses normalize their surrogate id via the safety-fenced `generatedIds` rule (+ `timestamps`); recording a POST mutates the oracle by one row — re-canonicalize the oracle after recording create-spec families, and point list/count specs at deterministic fixture state (per-run resets land with K); partial (`LIKE`) filters are case-sensitive on both engines (both stacks run PostgreSQL). **Skip/unskip rule:** specs that need authentication or resolved-tenancy are still *authored* in their module's phase but marked `requiresPhase: K` (or the phase that provides the capability — e.g. checkout e2e specs `requiresPhase: Y`); they are skipped-with-report until then. **Capability registry (R2-05):** the harness maintains the completed-phase/capability set (`packages/parity/capabilities.json`, updated by each phase's ported-log step); `requiresPhase` resolves against it — a spec authored after the capability landed runs immediately, and the providing phase performs a **global sweep** of every waiting spec (K unskips all `requiresPhase: K`, Y unskips all `requiresPhase: Y`, …). AO asserts zero stale skips remain. A module is NOT frozen-complete until its full matrix, including previously-skipped specs, is green.
15. **Contracts regen:** ensure swagger metadata complete; regenerate `packages/contracts`; drift alarm clean.
16. **Docs & freeze:** append a ported-log section to the phase file (decisions, deviations, drift found); mark the Laravel module frozen in §12's freeze table.

---

## 6. Dependency graph & parallel lanes

Static import graph (§3) says nearly everything depends only on Core — the real chains are runtime/domain ones. Phase dependencies below are the plan's contract; the DAG is:

```
A (user) ─┐                    B (agent)
          ├─> C (user) ─> D (user) ─┬─> E ─> F ─┬─> H (pilot) ─> I ─┬─> J ─> K ─┬─> L
B ────────┘                         └─> G ──────┘                  │           │
                                                                    │           ├─> M (Media) ─┐
                                                                    │           │              ├─> N (Content) ─> O (Menu)
                                                                    │           │              └─> AI (Builder, gated; after Q)
                                                                    │           └─> P ─> Q ─> R (Catalog)
                                                                    │                        │
                                                                    │     S (Cart, after K+L+Q) ─> Y (Order, after S+X+T/U/V/W)
                                                                    │     T (Discount)─(P, after S₁)  │
                                                                    │     U (Tax)─(after S₁)     ├─> AA (Webhooks) ─> AC (Audit)
                                                                    │     V (Shipping)─(Q, S₁)   │       Z (Notification, after K) ∥ AB (Support)
                                                                    │     W (Inventory)─(P, S₁)  │       AD (Transfer, after participants)
                                                                    │     X (Payment) ───────────┘
                                                                    (S₁ = S-contract-ready milestone: checkout-contract.md written,
                                                                     gateway signatures settled incl. Catalog/Core, owner approved)
                                                                    └─> AE (Search, after R)   AG (Realtime, after Z)
                                                                    I ─> AJ (Admin rewire)   AK (Storefront rewire)
                                                                    AI ─> AH (Extensions — last backend phase)
                                                                    AJ/AK ─> AL ─> AM ─> AN ─> AO (Cutover)
```

**Parallel execution lanes** (owner goal: several agents at once). Round-2 correction — **`S-contract-ready` (S₁) milestone:** `S₁ = checkout-contract.md written (incl. Catalog/Core gateways, pre-transaction vs transaction-bound phases, CheckoutTransactionContext), gateway signatures settled, owner approved`. T/U/V/W gate on S₁ (NOT completed S) plus their data deps; S continues its cart implementation in parallel; Y waits for full S+X+T/U/V/W. E provides fail-closed default adapters for checkout-consumed gateway tokens so S boots before T/U/V/W/Y land.

| Lane | Phases | Constraint |
|---|---|---|
| Foundation (user) | A → C → D | sequential, user-led; B runs as an agent parallel with A |
| Measurement | B | parallel with A; refresh after every Laravel release |
| Kernel | E → F; G (after B+D) ∥ E/F | G needs B's route inventory |
| Pilot+contracts | H → I | single agent calibration |
| Platform α | J → K → L | sequential (tenant → auth → user/setting); L may overlap K's tail |
| Platform β | M ∥ N → O | media ∥ content → menu |
| Catalog δ | P → Q → R | sequential; Q provides CatalogGateway (needed by S, V, AI) |
| Commerce ε | S ∥ T ∥ U ∥ V ∥ W, then Y | S after {E,F,G,I,J,K,L,**Q**}; **S₁ milestone released mid-S**; T/W after P+S₁; U after S₁; V after Q+S₁; Y after S+X+T+U+V+W; checkout e2e specs unskipped+verified in Y |
| Services ζ | Z (after K) ∥ AB (after K) ∥ commerce; AA after Y+R; AC after K+AA; AD after all participants | |
| Infra η | AE (after R) ∥ AG (after Z); AF incremental (per-module commands) with a closure pass after AH | |
| Final | AI (gated: builder v1) → AH → AJ/AK → AL → AM → AN → AO | Builder ports **before** Extensions (extensions system must activate Builder-shaped modules too); AJ can run in batches as areas finish |

---

## 7. Verification strategy (replaces per-module test porting)

- **Parity harness** (`packages/parity`, Phase G): JSON request specs per route family → `record` against running Laravel (with its seeded dev DB) → `replay` against NestJS (own DB, same seeders) → `diff` with normalization (timestamps, generated ids/tokens, file URLs, array ordering keys). A module phase is done when its spec matrix diffs clean.
- **DDL parity:** schema-diff script comparing `information_schema` of Laravel DB vs Nest DB after each module's migrations (allowed-diff list maintained in `packages/parity`).
- **Bruno smoke:** the existing Bruno collection (directory re-scoped `api-collections` per OQ-1), tagged per module in Phase B, is run against NestJS at each module's end (host-switched environment).
- **Static:** `pnpm -r build`, typecheck, eslint on every phase; full monorepo build before any phase is declared done.
- **Laravel's own Pest suite stays the safety net for Laravel work** until cutover; nothing in this plan touches it except the freeze protocol (§12).
- **vitest suites are written after the port** (AL–AN), per-module workspace projects, factories ported from Laravel factories as spec material.

Definition of done per module phase = loop steps 2–16 all checked + parity matrix clean + contracts regenerated + build/typecheck/lint clean + ported-log written.

---

## 8. Environments & infrastructure

- Monorepo: pnpm workspaces + turborepo. **`apps/backend` is excluded from workspace globs** (PHP app stays standalone; Phase C verifies admin/storefront package manager state before integrating).
- Node 24 LTS (pin via `engines` + `.nvmrc`; supported into April 2028 — Node 22 EOLs April 2027), NestJS 11.x, TypeScript strict. Validate sharp + Playwright on Node 24 in Phase C.
- Databases: same dev PostgreSQL instance, two logical DBs — existing `baxela` (Laravel) and `baxela_nest` (NestJS). DDL owner for `baxela_nest` = TypeORM migrations (per-module ports of the Laravel migrations); parity to Laravel DDL enforced by the schema-diff gate. (Alternative considered: letting Laravel run migrations on the Nest DB — rejected in OQ-9, revisit in review.)
- Compose additions (Phase C/D): `api` service (watch mode), `api-worker` (BullMQ) in Phase F; `reverb` stays until Phase AG/AK swap completes; `search`, `mail`, `redis`, `postgres` shared.
- No CI work in this plan (standing rule: no server deployed; verify locally). A CI phase can be added post-cutover.
- Production packaging (`infrastructure/docker/*/api` + compose.prod entries) is part of Phase AO.

## 9. Phase index (41 phases)

| # | File | Title | Executor | Depends on | Size | Notes |
|---|---|---|---|---|---|---|
| A | `A-research-and-adrs.md` | Research, learning & ADRs | **user** (AI=reviewer) | — | 2–4 wks | handoff exit criteria |
| B | `B-inventory.md` | Backend inventory & import graph | agent | — | S | ∥ A; re-runnable script |
| C | `C-workspace.md` | Monorepo workspace & tooling | **user** (AI=reviewer) | A | M | pnpm+turbo, compose `api` |
| D | `D-app-foundation.md` | NestJS app foundation | **user** (AI=reviewer) | C | M | bootstrap, TypeORM, swagger |
| E | `E-kernel-1.md` | Core kernel I — contracts layer | agent | D, B | L | errors, envelope, context, events |
| F | `F-kernel-2.md` | Core kernel II — engine room | agent | E | L | query svc, tenancy, queue, tokens |
| G | `G-parity-harness.md` | Parity harness & seed infra | agent | D, B | M | ∥ E/F |
| H | `H-contact-pilot.md` | Contact pilot (calibration) | agent | E,F,G | S | validates the loop |
| I | `I-contracts-package.md` | Contracts package & drift alarm | agent | H | S | openapi-typescript |
| J | `J-tenant.md` | Tenant module | agent | I | M | host/id resolution final |
| K | `K-auth.md` | Auth module | agent | J | L | guard, RBAC, 2FA, OTP |
| L | `L-user-setting.md` | User + Setting | agent | K (tail overlap) | M | |
| M | `M-media.md` | Media module | agent | I,J | M | sharp, storage |
| N | `N-content.md` | Content module | agent | I,J | M | pages, blocks, i18n |
| O | `O-menu.md` | Menu module | agent | N | S | ∥ N tail |
| P | `P-catalog-data.md` | Catalog I — data layer | agent | I,J | L | 23 migrations, 27 models |
| Q | `Q-catalog-admin.md` | Catalog II — admin APIs | agent | P | L | bulk of 74 routes |
| R | `R-catalog-public.md` | Catalog III — public/user APIs | agent | Q | M | storefront catalog |
| S | `S-cart.md` | Cart + checkout orchestration | agent | I,J,K,L,Q | M | owns CheckoutAction port; releases S₁ milestone |
| T | `T-discount.md` | Discount | agent | S₁,P | S | DiscountGateway impl |
| U | `U-tax.md` | Tax | agent | S₁ | S | TaxGateway impl |
| V | `V-shipping.md` | Shipping | agent | S₁,Q | M | ShippingGateway impl; admin/user routes only |
| W | `W-inventory.md` | Inventory | agent | S₁,P | S | InventoryGateway impl |
| X | `X-payment.md` | Payment (8 drivers) | agent | S | L | `{tenantSlug}` webhook tenancy; Stripe first |
| Y | `Y-order.md` | Order + checkout order-side | agent | S,X,K,L (+T/U/V/W) | L | OrderGateway; state machine; invoices; Core→Order inversion; unskips S checkout specs |
| Z | `Z-notification.md` | Notification | agent | K | M | mail, db, web-push |
| AA | `AA-webhooks.md` | Outbound webhooks | agent | Y,R | S | HMAC, retries |
| AB | `AB-support.md` | Support | agent | K | S | ∥ commerce |
| AC | `AC-audit.md` | Audit | agent | K,AA | S | |
| AD | `AD-transfer.md` | Transfer orchestration | agent | most modules | S | participants registry |
| AE | `AE-search.md` | Search / Meilisearch | agent | R | S | audit-first |
| AF | `AF-console.md` | Console commands & seeders closure | agent | incremental per module; closure after AH | M | nest-commander |
| AG | `AG-realtime.md` | Realtime (Reverb → socket.io) | agent | Z | M | clients swap to socket.io-client (OQ-7 resolved) |
| AH | `AH-extensions.md` | Extension system | agent | AI + all backend modules | L | npm lifecycle; last backend phase |
| AI | `AI-builder.md` | Builder module port | agent | gated: builder v1 done; Q,M,N,T (+W,Y for specs) | L | re-measure first; ports before AH |
| AJ | `AJ-admin-contracts.md` | Admin rewiring to contracts | agent | I + areas | M | batched |
| AK | `AK-storefront-contracts.md` | Storefront rewiring | agent | I,R,L,N,O,S,Y (+M) | S | + socket.io-client swap |
| AL | `AL-vitest-infra.md` | Vitest infra + core suites | agent | J,K,L parity | M | OQ-6 DB choice |
| AM | `AM-suites-commerce.md` | Catalog + commerce suites | agent | AL, Y | L | |
| AN | `AN-suites-platform.md` | Platform suites | agent | AL, AD | M | |
| AO | `AO-cutover.md` | Cutover & decommission | **user+agent** | all | M | gates list |

Size key: S ≤ ~2k LOC-equivalent, M ~2–5k, L > 5k or high complexity.

## 10. Execution protocol

- One branch per phase: `port/<letter>-<slug>` off `main`, merged by the owner after review. Conventional commits, monorepo scope rules (scope for `apps/api` is being decided — OQ-1).
- Agents never push; agents commit on the phase branch only when the owner's handoff message says so (the standing "commit only when asked" rule applies — the handoff is the ask).
- Every phase file ends with a **ported-log** section the executing agent fills in (decisions, deviations, drift discovered, leftovers). Phase files are living documents; the plan's history lives in git.
- Heavy commands follow the standing CPU rules: `nice -n 10`, one at a time, scoped runs during iteration.

## 11. Risks register (top items)

| Risk | Mitigation |
|---|---|
| Laravel drift under an active port (Builder work continues) | per-module freeze + inventory re-runs at phase start + drift section in ported-log |
| Parity harness false confidence (normalization hides real diffs) | per-normalizer safety rules (G, round 1): `ids` preserve identity via stable fixture mappings; `timestamps` only on named fields; `fileUrls` keep tenant+object path; `sortArraysByKey` only for semantically unordered sets; no raw secrets in goldens — assert structure/abilities instead; OTP values verified via delivery/expiry/consumption specs, not normalization |
| Nest silently weakens tenant isolation vs Laravel | tri-mechanism enforcement + DB triggers ported + concurrent-tenant parity specs (F); `parity:schema` compares triggers/CHECKs/partial indexes (G) |
| Query-service param mismatch breaks frontends | Phase F extracts param format from code + frontend usage before implementing; harness specs cover filter/sort/pagination on every list route |
| Core→Order import edge forces wrong ordering | Phase B investigates; inversion via contract event specified in E/F and Y |
| Money math drift | integer minor units + decimal strings at boundary (§4); parity specs assert exact totals |
| laravel-echo compatibility on cutover | resolved: clients swap to socket.io-client (AG→AJ/AK) |
| Token/auth behavioral gaps (lockout, 2FA edge cases) | K reads security-s* plans; specs cover auth flows incl. failures |
| Solo-owner throughput | lanes (§6) sized for 2–4 concurrent agents; pilot (H) calibrates per-phase effort |
| Queue/idempotency semantics lost in BullMQ translation | §6.1 snapshot/init/restore + §6.6 fencing ported as named contracts in F; verified under sync AND real-worker execution |

## 12. Freeze table

Maintained here; a module is frozen when its port phase starts (loop step 0 logs the freeze commit hash).

| Module | Frozen at commit | Ported in | Notes |
|---|---|---|---|
| Contact | 3d7e781b (review fixes @ 4d23939b) | H (`port/h-contact` @ 3d7e781b) | Public matrix green; admin/auth + module data specs staged (`requiresPhase: K` / `AD`); Contact DDL matching the oracle. |
| Tenant | 961a1187 (review fixes @ cc58b6e9/1884268c) | J (`port/j-tenant` @ 1884268c) | Identification + unauth/onboarding matrix green; 20 admin/onboarding specs staged `requiresPhase: K`; owner memberships/roles, row locks, provisioning transaction, unique-slug 422 deferred to K; 5 tables DDL parity, zero triggers. |
| Auth | 1884268c | K (`port/k-auth` @ 09c0b2fa, not merged, partial) | All 11 tables DDL parity + entities + real AccessGateway + **guard stack (token/permission/§3.2/machine + ability check) + sign-in/out/me + S.4 lockout + seeders + machine-token CRUD (3 routes) + proven dev machine-guard probe**; R2-05 sweep unskipped 14 specs (parity 33/0/33/0, ops 48); 2FA still fails closed; 2FA/OTP/reset/Google/SSO, sessions/permission-role CRUD, 34 routes, leftovers d/e/g + full sweep NOT ported. |

Urgent-bugfix protocol while a module is frozen: fix in Laravel (it serves traffic-in-dev), mirror in NestJS in the same change, add a parity spec reproducing the bug.

## 13. Sources of truth

- `docs/port/HANDOFF.md` — prior research; superseded only by this plan where they conflict.
- `apps/backend/AGENTS.md` + `apps/{admin,storefront}/AGENTS.md` — conventions (note: its "carriers" webhook example is stale — Shipping has no webhook routes).
- **`docs/plans/multi-tenancy.md`** (repo root; rev 4.10, approved architecture) — authoritative for: §2.1 model scoping, §3.1/§3.2 identification-vs-authorization, §4.4 table classification (94 store-owned / 39 installation-level), §6.1 queue lifecycle, §6.2 webhooks outbox, §6.3 payments per-tenant config, §6.4 media locking/generations, §6.5 execution boundaries, §6.6 idempotency, §6.7 store runtime/command modes, §6.8 search, §6.9 order documents, §6.10 transfer/export, §6.11 extensions, §6.12 notifications/rate-limits.
- **`apps/backend/docs/transfer.md`** (inside apps/backend — NOT repo-root docs/) — transfer standard.
- `docs/plans/template-builder*.md`, `docs/plans/security-s*.md`, `docs/plans/extension-e0-e2.md`, `docs/plans/gap-*.md`, `google-sign-in.md` — read when the relevant phase says so.
- Fresh code measurements: `scripts/port-inventory.sh` output (Phase B).

## 14. Open questions — round-1 dispositions (v0.2)

Status per round-1 review + source verification. **Resolved** items are decided unless the owner overrides; **refined** items carry a required deliverable in the named phase.

| OQ | Status (round 1) | Resolution |
|---|---|---|
| OQ-1 git scope | **Resolved** | `apps/api` commits use scope `api` (module suffixes allowed); Bruno collection moves to `api-collections`. Deliverable: update `.githooks/commit-msg` + `docs/COMMIT_CONVENTION.md` in Phase C, step 2 (hook currently rejects `api-collections`). |
| OQ-2 contracts naming | **Resolved** | Keep root `contracts/` (builder canonical) + `packages/contracts` (generated); README note in each (Phase C). |
| OQ-3 env validation | **Resolved** | zod for env only; class-validator stays for DTOs. |
| OQ-4 migration strategy | **Resolved** | Explicit TypeORM migrations, `synchronize` never enabled. |
| OQ-5 invoice PDFs | **Resolved (round 1)** | Invoices/credit notes are live and user-facing → **ported in Y**, renderer = headless Chromium (Playwright) behind `DocumentRendererInterface`. Not deferrable. |
| OQ-6 vitest DB | **Resolved** | PostgreSQL-only. |
| OQ-7 realtime | **Resolved** | Swap both frontends to socket.io-client (surgical swap in AG; completed in AK/AJ). |
| OQ-8 queue semantics | **Refined** | F must deliver the full mapping table: attempts, backoff (≠ `--sleep` idle polling), delays, timeouts, failed-job retention, job batches, after-commit dispatch, tenant-context stamping, job identity/duplicate delivery. |
| OQ-9 DDL ownership | **Resolved** | TypeORM owns `baxela_nest` DDL exclusively; parity enforced by the expanded schema gate. |
| OQ-10 turbo | **Resolved** | Keep turborepo, remote caching off. |
| OQ-11 Sentry | **Refined** | Env-gated `@sentry/nestjs` wired in D/E (not deferred to AO) so all phases benefit. |
| OQ-12 OpenAPI diff | **Refined** | I defines accepted-diff categories + schema/operation comparison rules; the accepted-missing list must be empty at AO. |
| — (new) RLS | **Resolved** | No PostgreSQL RLS in this port (parity with Laravel's app-scope + trigger model); post-cutover hardening is a separate future plan. |

---

*End of MASTER v1.1. Phase files follow in `phases/`.*
