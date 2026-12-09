# `<Letter>-<module>: <Title>`

> Derived from the Phase H Contact pilot (the first real module through the kernel).
> Copy this file to `docs/port/plan/phases/<Letter>-<module>.md`, replace the
> `<…>` placeholders, and delete the guidance notes. Read MASTER §5 (the loop)
> and §4 (conventions) first. Keep it self-contained: an agent with only this
> file + the repo must be able to execute it without guessing.

Written against MASTER v<X.Y> · Track: <track> · Executor: agent · Depends on: <phases> · Parallel with: <phases>

## Goal

<One paragraph: what the Laravel module does, which kernel capabilities it
consumes, and what "done" means (fully ported + frozen + public parity matrix
green + protected specs staged for K/other phases).>

Laravel source: `apps/backend/Modules/<Module>/**`.

## Module facts (fill from loop step 0; re-run `scripts/port-inventory.sh`)

- **Inventory (2026-12-05 → refreshed):** prod LOC `<n>`, controllers `<n>`, actions `<n>`, models `<n>`, migrations `<n>`, requests `<n>`, routes `<n>`; drift vs the recorded numbers: `<…>`.
- **Tables:** `<table_a>`, `<table_b>` — store-owned? (multi-tenancy §4.4) or installation-level.
- **Audience split:** `admin` `<n>` / `public` `<n>` / `user` `<n>` / `webhook` `<n>` / `machine` `<n>` / `onboarding` `<n>`.
- **Transfer participant (step 11b):** yes (port in THIS phase) / no.
- **Freeze:** record the frozen Laravel commit hash here (loop step 0).

## Port mapping (ADR-013/014)

| Laravel | Nest |
| --- | --- |
| `Schemas/Module.php` | `modules/<m>/module.ts` (NAME / NAME_LOWER / DB_PREFIX / ROUTE_PREFIX) |
| `Schemas/{Entity}Schema.php` | `modules/<m>/entities/{entity}.entity.ts` (colocated column const object) |
| `database/migrations/*` | `modules/<m>/migrations/*` (byte DDL parity; see the CHECK/trigger notes in the pilot log) |
| `app/Models/*` | entities + a `TenantRepository` subclass per store-owned entity (`provideTenantRepository`) |
| `app/Http/Requests/*` | `modules/<m>/dto/*.dto.ts` (one per entity; **Laravel message strings**; fixed shape) |
| `ErrorCodeEnum` + `Exceptions/*` + `lang/en/errors.php` | `modules/<m>/exceptions/{error-codes,lang/errors}.ts` (register the catalog) |
| `app/Actions/*` | `modules/<m>/actions/<audience>/*.action.ts` (single `handle()`; transactions) |
| `app/Http/Controllers/*` | `modules/<m>/controllers/<audience>/*.controller.ts` (thin; `@RouteName` byte-identical) |
| `app/Transformers/*` | `modules/<m>/mappers/*.mapper.ts` (field order = contract) |
| events / jobs / listeners | core contract events (`core/events/contracts/<family>`) + module listeners |
| `app/Gateways/*` | `modules/<m>/gateways/*` (register via `GatewayRegistry`) |
| `Transfer/{Name}Transfer.php` | `modules/<m>/transfer/<name>-transfer.ts` (implements `ModuleTransferInterface`) |
| `database/seeders/*` | `modules/<m>/seeders/*` + register in `console/seed.command.ts` SEED_ORDER |

## Loop checklist (MASTER §5 — follow in order)

0. **Pre-flight:** re-run the inventory; log drift; `git worktree add <path> -b port/<letter>-<slug> <verified tip>`; confirm both oracles up (Laravel :8085, Nest :8090 with `TENANT_DEV_DEFAULT=1`).
1. **Read the module end-to-end** (Schemas → migrations → models → requests → actions → controllers → transformers → events → gateways → routes → lang → config → seeders → tests as spec material).
2. **Column constants** colocated with entities.
3. **Migrations** → TypeORM migrations, byte DDL parity. Store-owned tables: create the `${table}_tenant_immutable` trigger (the kernel trigger migration runs before module migrations — see pilot note). Then `pnpm parity:schema`.
4. **Models** → entities + `TenantRepository` subclasses (`provideTenantRepository`).
5. **Requests** → DTOs (Laravel message strings; see the validation note).
6. **Errors** → error-code const + catalog registration.
7. **Actions** → single-`handle()` injectables.
8. **Controllers** → thin, audience dirs, `@RouteName('api.<m>.<audience>.…')`.
9. **Mappers** → plain functions + response interfaces.
10. **Events/jobs/listeners.**
11. **Gateways** (+ **11b** transfer participant).
12. **Seeders** + SEED_ORDER.
13. **Routes** mounted; record route-name ↔ permission mapping.
14. **Parity:** author the full spec matrix (below); `pnpm parity:record --module=<m>`; `pnpm parity:check --module=<m>` until the public matrix is green; protected specs carry `requiresPhase: K` (or the owning phase) and are skipped-with-report.
15. **Contracts:** swagger metadata complete; confirm `<m>` paths render in `/docs/api-json` (regen is I's).
16. **Docs & freeze:** ported log here + freeze in MASTER §12 + add `<Letter>` to `packages/parity/capabilities.json`.

## Parity matrix skeleton (loop step 14)

One spec **per route family** and **per error family** produced by the module
(`400/401/403/404/409/422/429/500`), under `packages/parity/specs/<m>/`:

- happy path per route family (public ones must be green in this phase);
- validation errors (invalid value + missing required — and verify the 422 body
  byte-matches Laravel, incl. `meta: []`);
- auth denials (`401`) + permission denials (`403`) — `requiresPhase: K`;
- not-found (`404`);
- tenant-scope: a wrong-tenant read must not leak the other tenant's rows — `requiresPhase: K`;
- create routes: normalize the server-generated `data.id` (`generatedIds`) and timestamps; never assert an auto-increment across databases.

## Verification

- Public/unauthenticated parity matrix green; protected specs recorded/staged.
- `pnpm -r build && typecheck && lint` green; `pnpm parity:schema` shows the module's tables MATCHING (remove their `schema-allowlist.json` entries).
- Secret grep on new goldens (no Authorization/cookies/OTP/token values).

## Acceptance criteria

- [ ] Module fully ported & frozen; public matrix green; protected specs staged.
- [ ] Ported log written; MASTER §12 updated.

## Ported log

(executing agent fills this in.)
