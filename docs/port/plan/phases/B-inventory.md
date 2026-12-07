# Phase B — Backend inventory & import graph

Written against MASTER v0.3 · Track: Measurement · Executor: agent · Depends on: — · Parallel with: A

## Goal

Commit a re-runnable inventory script and generate the reference documents every later phase cites: per-module stats, cross-module import graph (with cycle analysis), route inventory across **all six audiences**, events/jobs/listeners catalog, gateway-contract catalog, **Transfer participant catalog**, console-command catalog, and machine-API inventory. This turns MASTER §3 from a snapshot into a living measurement.

## Steps

1. Write `scripts/port-inventory.sh` (repo root, `sh`, no deps) that prints per module: prod LOC (`app/`), test LOC, counts of controllers/actions/models/migrations/requests/transformers, route count from `routes/api/**.php`, and the set of `use Modules\X` imports from `app/`. Output both a table (stdout) and `docs/port/inventory/<date>-stats.md`. **Parser strategy (R1-15 assessment):** document how route entries are extracted — naive grep is insufficient; either a small PHP script (`artisan route:list --json` from the dev container is the authoritative source) or a deliberate line-parser with stated limitations; pick one and record it.
2. **Import graph:** emit `docs/port/inventory/<date>-import-graph.md` with (a) the full module→module matrix, (b) cycle analysis. Known items to investigate and document precisely (file:line lists):
   - `Core → Order` edge: which files, what they import, and the recommended inversion (event contract vs gateway interface) for Phase E/F/Y.
   - `Auth ↔ Audit` cycle: how Laravel breaks it today; mirror that mechanism.
   - `Webhooks → Catalog/Order`: event subscriptions vs direct gateway calls — list each.
3. **Route inventory (all audiences):** parse `routes/api/{public,user,admin,webhook,machine,onboarding}.php` into `docs/port/inventory/<date>-routes.md`: method, path, name (`{module}.{audience}.{…}`), middleware, controller class, audience. Include the Webhooks `machine.php` routes (4 machine-API endpoints: list/show orders + products) and Tenant's `onboarding.php`. This is the parity-spec backbone (Phase G), the permission-name source (Phase K), and the audience-grammar cross-check (every `api.*` name must classify; flag any unclassified).
4. **Events/jobs catalog:** grep all `event(new …)` dispatches, listener registrations, queued jobs, `ShouldQueue` listeners → `docs/port/inventory/<date>-events-jobs.md` grouped by producing module. Mark cross-module events (→ `core/events` contracts) and every broadcast entry.
5. **Gateway/contract catalog:** list `Modules/Core/app/Contracts/{Gateways,Events,DTOs,Queries}` interfaces, their implementors, and every cross-module call site → `docs/port/inventory/<date>-gateways.md`. Call out the **complete checkout-consumed set (R2-07 — per CheckoutAction's imports)**: `UserGatewayInterface`, `InventoryGatewayInterface`, `CatalogGatewayInterface` (`getVariantSummaries`), `CoreGatewayInterface` (currency snapshot), `ShippingGatewayInterface`, `PricingModeResolverInterface`, `DiscountGatewayInterface`, `TaxGatewayInterface`, `OrderGatewayInterface` — with their owning phases (L/W/**Q**/**F**/V/T/U/Y).
6. **Transfer participant catalog (R1-08):** from `apps/backend/docs/transfer.md` (the authoritative doc — inside apps/backend, NOT repo root) + each module config's `'transfer' => ['class' => …]` registration: every participant, its class + registration location, sections + dependency ordering, its import/export routes, gateway dependencies, and which modules are **intentionally excluded** (Auth, Audit, Cart, Notification, binary Media files). → `docs/port/inventory/<date>-transfer.md`. Participant implementations are assigned to their module phases; AD owns only orchestration/registry/locking.
7. **Console-command catalog:** all `protected $signature` commands + schedule registrations + `core.tenancy.command_modes` entries → `docs/port/inventory/<date>-commands.md` (input to AF). Include Notification's Telegram polling/webhook-registration commands.
8. **Queue/audit:** record actual queue connection usage (db), retry/backoff settings, `job batches`, delayed/scheduled jobs, and the §6.1 payload-stamping call sites.
9. Re-run the script; paste fresh output into the docs; commit everything (`docs(port): backend inventory snapshot + script`).

## Verification

- Script runs green from repo root and regenerates identical numbers on a clean tree; route counts reconcile with `artisan route:list --json` (if used).
- Spot-check 5 random rows of each catalog against the source files; transfer catalog matches the registrations in module configs exactly.

## Acceptance criteria

- [ ] Script committed and idempotent; parser strategy documented.
- [ ] All seven inventory docs exist under `docs/port/inventory/` with today's date (stats, import-graph, routes, events-jobs, gateways, transfer, commands).
- [ ] Core→Order and Auth↔Audit analyses include concrete file:line evidence and an inversion recommendation each.
- [ ] Machine routes and unclassified-name check present in the routes doc.

## Out of scope

Writing any NestJS code; judging or changing Laravel code; measurement of admin/storefront (AJ/AK will inventory types then).

## Ported log

**2026-12-07 (Phase B executed, ZCode agent, branch `port/b-inventory` at plan v1.1):**

- Scripts: `scripts/port-inventory.sh` (POSIX sh, optional REPO_ROOT arg, markdown to stdout) + `scripts/port-routes.py` (authoritative `artisan route:list --json` classification; framework/platform/public-exception special cases).
- Measured source: **live dev tree** at `6b3561bf` (+uncommitted) — freshest Laravel, matching what the parity harness will record against. Docs record the commit in their headers.
- Numbers: **24 modules** (was 23 at planning), 115,027 prod LOC, 50,174 test LOC, **473 classified API routes** (0 unclassified, 0 unnamed; 1 framework route = `/broadcasting/auth`, AG's replacement).
- **Drift found vs plan v1.1:** (1) NEW module **Carousel** — 2,161 LOC, 13 routes, imports Core, imported by Builder; needs an owner phase decision (import-graph analysis #4). (2) Builder grew 3,502 → 5,162 LOC (expected; AI re-measures). (3) **Search is live** — six `catalog:search:*`/`reindex` commands + worker-death assumption; AE's "dormant" hypothesis is settled toward outcome (a).
- Cycle analyses: Core→Order = exactly one DTO import (inversion: move `GetOrderOutput` Core-side); Auth↔Audit broken via contract events in K/AC; Webhooks machine controllers read Order/Catalog models directly (→ gateway calls in AA).
- Acceptance criteria: all seven docs + both scripts committed; script idempotent (re-run diff clean).
