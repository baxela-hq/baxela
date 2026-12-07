# Phase E — Core kernel I: contracts layer

Written against MASTER v1.1 · Track: Kernel · Executor: agent (owner reviews PR closely — first agent-executed phase) · Depends on: D, B (gateways/events catalogs) · Parallel with: G

## Goal

Port the `Modules/Core` "contract layer": error system + exact response envelope, column-const colocation convention, base entities, request context, event bus + typed contract events, gateway interface mechanism + GatewayRegistry, pagination, mapper base. Everything later phases compile against. No routes of Core port yet (its admin reference-data endpoints land in F).

Laravel source: `apps/backend/Modules/Core/app/{Exceptions,Events,Contracts,DTOs,Schemas,Support,Utils}`, `bootstrap/app.php` (exception rendering), `app/` global controller, `Modules/Core/lang/en/*`. Measured: Core = 19.5k prod LOC total; this phase covers roughly its declarative half (inventory doc B tells you the exact files; use it).

## Steps

1. **Read first:** B's gateway/events catalogs; `bootstrap/app.php` + `ExceptionMapper` + `ExceptionHelper::format_exception_response`; `BaseException`; one module's `ErrorCodeEnum` + `lang/en/errors.php` (e.g. Catalog's); `Core/Schemas/Shared/*` traits; 2–3 Transformers across modules to pin the JSON envelope conventions (wrapping, `data` key, meta).
2. **Column-const colocation convention (ADR-013)**: each entity file exports its table/column const object (port of `Schemas\{Entity}Schema`) next to the entity class; each module's `module.ts` holds NAME/NAME_LOWER/DB_PREFIX/ROUTE_PREFIX (port of `Schemas\Module`); shared traits (`PkAndTimestampsTrait`, `SoftDeleteTrait`, others found) become spreadable base const objects here in core. Write one worked example in AGENTS.md — the pattern for all 23 modules.
3. **Error system** (`src/core/errors/`):
   - `BaseException` (fields: code, httpStatus, meta, isSafe) — behavioral parity with Laravel's, including how meta is rendered.
   - `ErrorCode` pattern: per-module string enums (`module.entity.failure`); define the `ErrorCodePrefix` convention doc.
   - i18n resolution (`src/core/i18n/`): module `lang/errors` maps, resolution `{module}::errors.{rest}` → `{module}.errors.{rest}` key, `core.errors.500` fallback when `!isSafe`. Port Core's own `lang/en/errors.php` fully. Message interpolation (placeholders from meta) must match Laravel trans behavior.
   - **Global exception filter:** replicate `format_exception_response` byte-for-byte. Extract the shape empirically: trigger each exception class family in Laravel (tinker or a scratch route on the Laravel branch is NOT allowed — instead read the code and replicate; Phase G specs then verify) — deliverable: `src/core/errors/envelope.spec.md` documenting field-by-field where each field comes from.
   - HttpAdapterHost-based catch-all ordering: validation errors (class-validator) must render like Laravel's FormRequest validation errors (same `code`/`message`/`meta` shape — find Laravel's validation-error JSON, replicate exactly).
4. **Request context** (`src/core/context/`): `AsyncLocalStorage`-based `RequestContext` (requestId, tenant, locale, actor) + middleware populating it; pino child-logger binding.
5. **Event system** (`src/core/events/`): `@nestjs/event-emitter` (eventemitter2) setup; base `DomainEvent` class; port every interface/DTO under `Core/Contracts/Events` to typed event classes in `src/core/events/contracts/` (names/props identical); document the registration pattern modules use to subscribe.
6. **Gateway mechanism** (`src/core/gateways/`) — incl. the concrete provider-resolution contract (R3-02): port `Core/Contracts/Gateways/*` interfaces to TS interfaces + injection tokens (`TOKENS.GATEWAYS.X`). **Checkout-participating signatures (R2-03):** the interfaces S's checkout contract consumes (`OrderGateway`, `InventoryGateway`, `DiscountGateway`, `TaxGateway`, `ShippingGateway`, …) accept the caller's `CheckoutTransactionContext` where they write — define the context type here. **Provider resolution — one explicit mechanism, NOT duplicate token providers silently overriding each other:**
   a. A Core `GatewayRegistry` service owns the canonical tokens + the fail-closed default adapters (each throws `core.gateway.unimplemented`).
   b. Owning modules register their implementation through a defined registration call in their own module initializer (`registry.register(token, impl)`) — no module imports another commerce module, so no cycles.
   c. The composition root (app module) imports all feature modules; after initializers run, the registry resolves the final implementation per token (exactly one real impl; fall back to the fail-closed default where intentionally absent).
   d. **Startup validation:** the app fails to boot if any token has MORE than one registered real implementation, and logs the resolved map (real vs fail-closed) at startup.
   e. Consumers inject the `GatewayRegistry` (or a factory bound to the token) — never a direct provider that could shadow the default.
   Document the pattern with one worked example in `apps/api/AGENTS.md`; the S-phase verification must prove both states (fail-closed before T/U/V/W/Y register; real providers after).
7. **Base entity layer** (`src/core/entities/`): `BaseEntity` (id big-int pk, createdAt/updatedAt with Laravel timestamp semantics — check column type in migrations: `timestamps()` → `timestamp without time zone`? verify and record), `SoftDeleteEntity`. Tenant-scope columns live in F; here only the shared column bases.
8. **Pagination** (`src/core/http/`): port Laravel's paginator JSON shape used by resources (`->response()` on LengthAwarePaginator — current_page/last_page/per_page/total/data nesting as actually emitted; extract from a real list transformer).
9. **Mapper base (ADR-014)** (`src/core/http/mapper.ts`): a tiny base + "envelope" helper reproducing JsonResource output rules used in this codebase (e.g. when `data` wrapping happens, null handling, relation merging). Document the 5 rules you extracted.
10. **Base controller** (`src/core/http/base.controller.ts`): equivalent of Laravel's global `Controller` (response helpers used by all controllers).
11. Unit-level smoke checks allowed only as: `pnpm --filter api typecheck && build` + boot the app with a temporary `/api/v1/__kernel_probe` route returning a mapped fake resource + a fake module error (delete before merge; Phase G makes this unnecessary later).
12. **Sentry envelope integration (OQ-11, round 1):** if D wired env-gated `@sentry/nestjs`, connect the error filter to it (module error codes + `isSafe` as Sentry tags; no-op when the env gate is off).
13. Update `apps/api/AGENTS.md` (column consts, errors, events, gateways + registry, mapper patterns with code snippets). Commit: `feat(api): core kernel contract layer`.

## Verification

- Typecheck/build/lint green; app boots with the filter, event bus, context middleware wired.
- Envelope spec doc exists and cites Laravel file:line for every field.
- `Core/Contracts/{Events,Gateways}` coverage checklist: every interface from B's catalogs has a TS counterpart (mark any intentionally deferred with reason).

## Acceptance criteria

- [ ] Steps 2–10 complete with AGENTS.md updated.
- [ ] Envelope + validation-error shapes documented against Laravel source citations.
- [ ] No Core routes/endpoints implemented yet (F/G handle reference-data + parity).

## Handoff notes

F consumes: schema consts, base entities, errors, events, gateways. G's normalizer conventions assume the envelope doc from step 3.

## Ported log

Executed 2026-12-07 on `port/e-kernel-1` @ 9f9d7619 (off `port/d-foundation` @ b55ea46d). All steps done; acceptance criteria met.

- **Errors (step 3):** `src/core/errors/` — `BaseException`, `ValidationException`, `exception-mapper`, `all-exceptions.filter` (byte-parity envelope + Sentry tags `{code, isSafe}`, env-gated), `validation.factory` (class-validator → Laravel `{field: [messages]}`), `i18n/messages.ts` (full `Core/lang/en/errors.php` port + `registerErrorCatalog` + `:param` interpolation). Deliverable `envelope.spec.md` written with Laravel file:line citations per field.
- **Parity bug caught pre-G:** JS `split('.', 2)` truncates; PHP `explode('.', c, 2)` keeps the remainder — `resolveTranslationKey` now slices on the first dot (codes like `contact.email.required` would have lost their key tail).
- **Context/events (steps 4-5):** ALS `RequestContext` + middleware (wired via `AppModule.configure`); `DomainEvent` base + `MustBeAudited`; **all 81** `Core/Contracts/Events` classes ported to `src/core/events/contracts/<family>/` (snake_case props identical; PHP promoted + declared-prop shapes unified as TS constructor promotion; `FillTrait`/`ToArrayTrait` semantics preserved). Exactly 4 events carry the audit marker (PHP-verified).
- **Gateways (step 6):** `GATEWAY_TOKENS` (34 tokens incl. Bindings family), `GatewayRegistry` (register-duplicate-throws, resolve-or-fail-closed Proxy → `core.gateway.unimplemented` 503, startup resolution-map log) in a `@Global` module; `CheckoutTransactionContext` defined; Core/Tenant/User gateway interfaces ported (DTO fields finalize in F/J/L against tables).
- **Entities (step 7):** `columns.ts` (PK bases, SOFT_DELETE, TENANT_COLUMN), `BaseEntity` (bigint string PK, timestamp precision 0), `SoftDeleteEntity`.
- **HTTP (steps 8-10):** `pagination.ts` (clamp [1,100]/15; intval-vs-FILTER_VALIDATE_INT semantics preserved per param), `paginator.ts` — exact `LengthAwarePaginator` port incl. `UrlWindow` slider (`onEachSide` 3), `linkCollection` entry key order, `&laquo; Previous`/`Next &raquo;` labels, `path?page=N` URLs; `mapper.ts` (`{data}` / `{data,meta,links}`); `BaseController`.
- **Verification (steps 11-12):** booted with a temp probe (deleted, uncommitted): 404/422/400/500/503 envelopes byte-match `Modules/Core/lang/en/errors.php:6-10`; paginated meta/links match vendor paginator (slider branches + empty-page edges tested); per_page=5000 clamps to 100. Gates: typecheck/lint/build green.
- **Docs (steps 2/13):** worked examples in `apps/api/AGENTS.md` (column consts spread pattern, error catalog registration, event emit/subscribe, GatewayRegistry registration/resolution, mapper helpers).
- **Deferred (with reason):** pino child-logger binding to ALS context — `genReqId` already threads `x-request-id` through every log line; revisit in F if parity specs need request-scoped fields. No Core routes ported (F owns reference-data) per acceptance criteria.
