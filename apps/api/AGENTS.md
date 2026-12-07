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

### Mapper / response envelope

Controllers extend `BaseController` and return via `respondSingle` / `respondCollection` / `respondPaginated(page, req)` — never hand-roll `{data, meta, links}`; `src/core/http/paginator.ts` reproduces Laravel's `LengthAwarePaginator` serialization exactly (windowed `meta.links` with `...` gaps, `&laquo; Previous`/`Next &raquo;` labels, `path?page=N` URLs, per_page clamped `[1,100]` default 15).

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

Local dev port: **8090** (host 3000/3001 are the storefront/builder containers). Health: `GET /api/v1/health` (terminus, pings `baxela_nest`). Swagger (dev-only): `/docs/api`.

## Environment

Copy `.env.example` → `.env`. Env validation (fail-fast) lands in Phase D. Dev database: `baxela_nest` on the compose PostgreSQL (see root compose `api` service; create with the one-liner in the README below until an init script lands).

## Verification per change

1. `pnpm --filter api typecheck && pnpm --filter api lint && pnpm --filter api build` — all three, every time.
2. Phase-scoped parity runs once the harness exists (`pnpm parity:check --module=…`).
3. Heavy commands: `nice -n 10`, one at a time (owner's 4-core machine).

## Commits

Scope `api` (this app): `feat(api): …`, module suffix allowed (`feat(api/media): …`). `api-collections` is the Bruno collection. Conventional commits enforced by hook.
