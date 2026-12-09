# AGENTS.md — apps/api (NestJS)

The Baxela backend's NestJS successor to `apps/backend` (Laravel). Ported phase by phase per `docs/port/plan/MASTER.md` — read that first, then the phase file you're executing. Laravel stays the behavioral reference until cutover.

## Stack

- Node **24** (`.nvmrc`; local tooling on 22 works, containers run 24), NestJS 11, TypeScript strict, TypeORM (data-mapper), class-validator DTOs.
- No tests are written during the port — verification is the parity harness (`packages/parity`, golden-master vs Laravel) + typecheck/lint/build. Vitest suites come in phases AL–AN.

## Structure (per MASTER §4, ADR-013/014)

```
src/
  main.ts  app.module.ts
  core/                    # kernel (port of Modules/Core)
  modules/<module>/        # one Nest module per Laravel module
    module.ts              #   NAME, DB_PREFIX, ROUTE_PREFIX
    <module>.module.ts
    entities/              #   TypeORM entities + colocated table/column const objects
    migrations/
    dto/                   #   request DTOs — API shape, separate from entities
    actions/               #   single-handle() injectables (port of Laravel Actions)
    controllers/{admin,public,user,webhook,machine,onboarding}/
    mappers/               #   response functions + interfaces (port of Transformers)
    events/  jobs/  gateways/  transfer/  seeders/
    exceptions/            #   error-code enum, exception classes, lang/en/errors
```

## Non-negotiable conventions (from MASTER §4; violations are review blockers)

- **Column constants colocated with entities** — never hardcode table/column names; each entity file exports its const object. Schemas are module-internal.
- **Six route audiences** (`admin|user|public|webhook|machine|onboarding`) mirror Laravel's `ResolveTenant` grammar; unclassified API route names fail closed.
- **Thin controllers → actions**: controller injects an action, validates via DTO, returns a mapped response. Business logic lives in actions with one `handle()`.
- **One DTO per entity**, shared create/update; fixed payload shape — every key always present, values may be `null`; the `sometimes` rule is forbidden.
- **Error envelope**: module error-code enums + exceptions carrying `{code, httpStatus, meta, isSafe}`; the global filter renders Laravel's exact envelope; messages resolve from `exceptions/lang/en/errors.ts` with `core.errors.500` fallback when `!isSafe`.
- **Route identity**: paths and Laravel route names byte-identical (`/api/v1/{prefix}/...`, `api.{module}.{audience}.{…}`); permissions derive from route names.
- **Cross-module access** only via `core/gateways` interfaces (resolved through the `GatewayRegistry`) or contract events — never another module's entities/tables.
- **Money**: integer minor units in arithmetic; decimal strings at the API boundary; never JS floats.
- **Tenancy** (Phase F): tenant-owned entities extend the tenant base; raw query-builder access only via `tenantScopedQb()`; direct Repository/EntityManager/DataSource use on tenant tables is lint-banned.

## Kernel patterns (Phase E — worked examples)

### Column consts + entity (ADR-013)

Shared bases live in `src/core/entities/columns.ts` (`PK`, `PK_AND_TIMESTAMPS`, `PK_AND_CREATED_AT`, `SOFT_DELETE`, `TENANT_COLUMN`). Worked example — a module entity ports `Schemas/{Entity}Schema` as a const object next to the class:

```ts
// modules/contact/entities/contact-message.entity.ts
import { BaseEntity } from '../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../../core/entities/columns';

// Spread the shared bases in, then add entity columns — the port of
// Schemas/{Entity}Schema + the PkAndTimestamps/SoftDelete traits.
export const CONTACT_MESSAGE_COLUMNS = {
    TABLE: 'contact_messages',
    ...PK_AND_TIMESTAMPS,
    NAME: 'name',
    EMAIL: 'email',
    PHONE: 'phone',
    SUBJECT: 'subject',
    CONTENT: 'content',
    STATUS: 'status',
    IP_ADDRESS: 'ip_address',
} as const;

export class ContactMessage extends BaseEntity {
    // ...column decorators referencing CONTACT_MESSAGE_COLUMNS.* — no literals
}
```

Never hardcode a table/column string outside the const object; mappers/DTOs/actions import the consts.

### Errors

Throw `BaseException(code, httpStatus?, meta?, isSafe?)` from actions. Module error catalogs register at module init:

```ts
// modules/contact/exceptions/lang/en/errors.ts
import { registerErrorCatalog } from '../../../../core/errors/i18n/messages';

export const CONTACT_ERRORS = {
    email: { required: 'The email field is required.' },
};
registerErrorCatalog('contact', CONTACT_ERRORS); // module initializer

// anywhere in the module:
import { BaseException } from '../../../../core/errors/base.exception';
throw new BaseException('contact.email.required', 400, { field: 'email' });
```

Envelope shape + message resolution: see `src/core/errors/envelope.spec.md` (cites the Laravel file:line for every field). DTO validation errors need no work — the global pipe + filter already render `http.422` with `{field: [messages]}`.

### Events

Contract events are typed classes under `src/core/events/contracts/<family>/` — names and snake_case props identical to `Modules/Core/Contracts/Events/*` (all 81 ported in E). Producers construct and emit; consumers subscribe by class:

```ts
import { ContactMessageCreatedEvent } from '../../core/events/contracts/contact';

this.events.emit(ContactMessageCreatedEvent.eventName(), new ContactMessageCreatedEvent(/* props */));

// listener (any module — no import of the producer module):
@OnEvent(ContactMessageCreatedEvent.eventName())
handleContactCreated(e: ContactMessageCreatedEvent) { /* ... */ }
```

Events implementing `MustBeAudited` (search-admission override, tenant central ops, idempotency-unresolved) carry `readonly _mustBeAudited = true as const` — the audit listener treats them as preconditions, not afterthoughts.

### Gateways + registry (R3-02 — one resolution mechanism)

Consumers NEVER inject a provider under a gateway token. Owning modules register; everyone resolves through the global `GatewayRegistry`:

```ts
// owning module's initializer (e.g. Tenant module in J):
export class TenantModule implements OnModuleInit {
    constructor(private readonly registry: GatewayRegistry, private readonly impl: TenantGatewayImpl) {}
    onModuleInit(): void {
        this.registry.register(GATEWAY_TOKENS.TENANT, 'TenantGateway', this.impl);
    }
}

// consumer (any module, no import of Tenant):
const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
```

Duplicate real registrations fail the boot (`register` throws); unresolved tokens return a fail-closed proxy throwing `core.gateway.unimplemented` (503). The startup log prints the resolution map (real vs fail-closed). Checkout-participating gateways additionally take a `CheckoutTransactionContext` (`src/core/gateways/checkout-transaction-context.ts`) where they write — the S-phase contract.

### Tenancy runtime (Phase F) — the three enforcement mechanisms

`TenantContextService` (`core/tenancy/tenant-context.service.ts`) is the port of Laravel's TenantContext: modes INACTIVE/TENANT/CENTRAL, snapshot stack, `runForTenant`/`runCentral`, `cachePrefix()`. State lives in the ALS store (Laravel used a process singleton; Node serves concurrent requests per process), with a process-global fallback for CLI. **Never** query tenant tables outside MODE_TENANT.

1. **`TenantRepository`** (`core/db/tenant.repository.ts`) — extend it for every tenant-owned entity's repo. Reads get the tenant predicate (CENTRAL passes through; INACTIVE throws — platform-tier entities declare `static platformTier()`); `save()` stamps `tenant_id` and rejects mismatches; `update()` rejects `tenant_id` changes.
2. **`tenantScopedQb()` + lint bans** (`core/tenancy/tenant-scoped.ts` + `eslint.config.mjs`) — the only sanctioned raw-builder path. `src/modules/**` may not import `Repository`/`EntityManager`/`DataSource` from typeorm nor call `.createQueryBuilder(`; kernel code may not call `context.central()/runCentral()` outside `core/tenancy/**`.
3. **DB triggers** — migration `999999_create_tenant_id_immutability_triggers` generates `BEFORE UPDATE` triggers over `TenantTableInventory` (96 store-owned tables; tables created by later phases are picked up by the AO schema gate — documented divergence from Laravel's throw-on-missing).

Stage 1 (`NormalizeTenantRequestMiddleware`, global) normalizes transport signals; Stage 2 (`ResolveTenantGuard`, first APP_GUARD) applies the six-audience grammar from the `@RouteName('api.…')` metadata and resolves in Laravel's priority order (X-Tenant-Id admin-only → X-Tenant-Host public/user → Host → fallback list → 404 `core.tenant.not_found`). `DevDefaultTenantGateway` registers only when `TENANT_DEV_DEFAULT=1` in non-production — the stand-in for J's real gateway (production stays fail-closed).

### Queue + idempotency (Phase F)

Dispatch helpers stamp `{tenant_id?, central_operation?}` markers (§6.1); `withTenantLifecycle()` wraps every job attempt (push → init from payload → run → pop+restore). Workers consume via `src/worker.ts` (compose `api-worker`); failed jobs mirror into the `failed_jobs` table (OQ-8 mapping in `core/queue/oq-8-queue-mapping.md`). Idempotency is the full §6.6 contract — `IdempotencyInterceptor` (reserve ON CONFLICT DO NOTHING, fenced completion, fenced reclamation, replay) + `IdempotencyCommitMarker.mark()` inside the action's transaction. Query lists go through `QueryService.apply(qb, spec, req.query)` (`core/query/param-format.md` documents the spatie param format and the `http.400` rejection envelope).

**TypeORM 1.x gotcha:** `dataSource.query()` on UPDATE/DELETE/INSERT … RETURNING returns `[rows, affected]` — destructure before counting, `.length` lies.

Controllers extend `BaseController` and return via `respondSingle` / `respondCollection` / `respondPaginated(page, req)` — never hand-roll `{data, meta, links}`; `src/core/http/paginator.ts` reproduces Laravel's `LengthAwarePaginator` serialization exactly (windowed `meta.links` with `...` gaps, `&laquo; Previous`/`Next &raquo;` labels, `path?page=N` URLs, per_page clamped `[1,100]` default 15).

## Parity harness (Phase G) — `packages/parity`

Laravel is the oracle. Verification is **record → replay → diff**, not a test
suite. Full reference: `packages/parity/README.md`.

```sh
pnpm parity:record --module=<m>   # capture Laravel -> committed goldens
pnpm parity:check  --module=<m>   # replay goldens against Nest (exit 1 on DIFF/ERROR)
pnpm parity:schema                # expanded DDL gate vs the Laravel dev DB
pnpm parity:capabilities --sweep  # completed phases + specs still waiting
```

Rules every module phase follows (MASTER loop step 14):

- **One spec per route family + one per error family** (`400/401/403/404/409/422/` `429/500` where the module produces them), under `packages/parity/specs/<module>/`.
- Specs that need auth/tenancy/machine tokens are authored now but carry
  `requiresPhase: K` (or the owning phase, e.g. `Y` for checkout). They are
  **skipped-with-report**, never silently passed; the completing phase does the
  global sweep.
- **Normalizers are opt-in and safety-checked in code** (`specs` are rejected at
  load if they try to mask pagination meta, use a wildcard, or normalize without
  a logged reason). The forbidden move: normalizing away a real diff without a
  written reason in `notes`.
- Goldens are redacted before writing (Authorization/cookies/OTP/tokens never
  stored raw). The recorder never reseeds/wipes the Laravel dev DB.
- The expanded schema gate compares tables, columns, FKs, indexes (incl. partial
  predicates), CHECKs, triggers + trigger functions, sequences, enums and
  views/functions. Not-yet-ported objects live in `schema-allowlist.json` with
  written reasons; anything else (including a dropped trigger) fails.

Current bootstrap: `pnpm parity:check` is green except the **known health-route
drift** (`api.core.public.health.show` is `/core/public/health` in Laravel, while
FIXED in review: the route moved to `core/public/health` (byte-parity with `api.core.public.health.show`); the D `/health` route was dead under F's guard (unclassified) and is gone.

## Commands

```sh
pnpm --filter api dev          # nest start --watch (tsc-based)
pnpm --filter api build        # tsc → dist
pnpm --filter api typecheck    # no-emit
pnpm --filter api lint         # eslint (extends root flat config)
pnpm --filter api migration:run | migration:revert | migration:show   # TypeORM CLI via src/data-source.ts
pnpm build | typecheck | lint  # turbo across the workspace (from root)
```

**Why `nest start --watch` and not tsx for the app:** esbuild-based runners (tsx) do not emit decorator metadata, so NestJS constructor injection silently resolves `undefined`. Anything needing DI runs through tsc (dev/build); tsx is fine for DI-free scripts (data-source/migrations). `db:seed` arrives with the Core console (Phase F).

Local dev port: **8090** (host 3000/3001 are the storefront/builder containers). Health: `GET /api/v1/core/public/health` (Laravel-shape stack health: database/redis/queue checks, 503 when down; `?strict=1` escalates). Swagger (dev-only): `/docs/api`.

## Environment

Copy `.env.example` → `.env`. Env validation (fail-fast) lands in Phase D. Dev database: `baxela_nest` on the compose PostgreSQL (see root compose `api` service; create with the one-liner in the README below until an init script lands).

## Verification per change

1. `pnpm --filter api typecheck && pnpm --filter api lint && pnpm --filter api build` — all three, every time.
2. Phase-scoped parity: `pnpm parity:check --module=…` (record first if the module's goldens changed: `pnpm parity:record --module=…`). `pnpm parity:schema` after any migration.
3. Heavy commands: `nice -n 10`, one at a time (owner's 4-core machine).

## Commits

Scope `api` (this app): `feat(api): …`, module suffix allowed (`feat(api/media): …`). `api-collections` is the Bruno collection. Conventional commits enforced by hook.
