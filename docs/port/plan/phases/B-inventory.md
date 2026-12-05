# Phase B — Backend inventory & import graph

Written against MASTER v0.1 · Track: Measurement · Executor: agent · Depends on: — · Parallel with: A

## Goal

Commit a re-runnable inventory script and generate the reference documents every later phase cites: per-module stats, cross-module import graph (with cycle analysis), route inventory split by audience, events/jobs/listeners catalog, gateway-contract catalog, and console-command catalog. This turns MASTER §3 from a snapshot into a living measurement.

## Steps

1. Write `scripts/port-inventory.sh` (repo root, `sh`, no deps) that prints per module: prod LOC (`app/`), test LOC, counts of controllers/actions/models/migrations/requests/transformers, route count from `routes/api*.php`, and the set of `use Modules\X` imports from `app/`. Output both a table (stdout) and `docs/port/inventory/<date>-stats.md`.
2. **Import graph:** emit `docs/port/inventory/<date>-import-graph.md` with (a) the full module→module matrix, (b) cycle analysis. Known items to investigate and document precisely (file:line lists):
   - `Core → Order` edge: which files, what they import, and the recommended inversion (event contract vs gateway interface) for Phase E/F/Y.
   - `Auth ↔ Audit` cycle: how Laravel breaks it today; mirror that mechanism.
   - `Webhooks → Catalog/Order`: event subscriptions vs direct gateway calls — list each.
3. **Route inventory:** for each module, parse `routes/api/{public,user,admin,webhook}.php` into `docs/port/inventory/<date>-routes.md`: method, path, name (`{module}.{area}.{entity}.{action}`), middleware, controller class. This is the parity-spec backbone (Phase G) and the permission-name source (Phase K).
4. **Events/jobs catalog:** grep all `event(new …)` dispatches, listener registrations in `EventServiceProvider`s, queued jobs, `ShouldQueue` listeners → `docs/port/inventory/<date>-events-jobs.md` grouped by producing module. Mark each event that crosses module boundaries (those become `core/events` contracts).
5. **Gateway/contract catalog:** list `Modules/Core/app/Contracts/{Gateways,Events,DTOs,Queries}` interfaces, their implementors, and every cross-module call site → `docs/port/inventory/<date>-gateways.md`.
6. **Console-command catalog:** all `protected $signature` commands + schedule registrations (`Kernel`/console.php) + `core.tenancy.command_modes` entries → `docs/port/inventory/<date>-commands.md` (input to AF).
7. **Queue/audit:** record actual queue connection usage (db), retry/backoff settings, any `job batches`, and which jobs are delayed/scheduled.
8. Re-run the script; paste fresh output into the docs; commit everything (`docs(port): backend inventory snapshot + script`).

## Verification

- Script runs green from repo root with `sh scripts/port-inventory.sh` and regenerates identical numbers on a clean tree.
- Spot-check 5 random rows of each catalog against the source files.

## Acceptance criteria

- [ ] Script committed and idempotent.
- [ ] All five inventory docs exist under `docs/port/inventory/` with today's date.
- [ ] Core→Order and Auth↔Audit analyses include concrete file:line evidence and an inversion recommendation each.

## Out of scope

Writing any NestJS code; judging or changing Laravel code; measurement of admin/storefront (AJ/AK will inventory types then).

## Ported log

(executing agent fills this in.)
