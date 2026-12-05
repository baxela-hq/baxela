# Phase AJ — Admin app rewiring to generated contracts

Written against MASTER v0.1 · Track: Frontends · Executor: agent (frontend conventions per `apps/admin/AGENTS.md`) · Depends on: I + each feature area's backend phase done (batched) · Parallel with: backend phases as areas complete; final pass after AH/AI

## Goal

Replace the ~455 hand-mirrored API types in `apps/admin` with imports from `@baxela/contracts`, batch by feature area, so the generated package becomes the single source of API truth and its drift alarm actually protects the app.

## Steps

1. **Inventory:** extract the hand-mirrored type list per feature area (map to the module graph's admin feature areas); cross-check each against `@baxela/contracts` exports; write the batch plan (order: areas whose backend is fully ported first).
2. Per batch (one PR per feature area):
   a. Swap local type definitions for `@baxela/contracts` imports (via the package's public exports only — no deep imports).
   b. Resolve mismatches: if the generated type disagrees with the hand-mirrored one, the HAND-MIRROR is presumed stale — verify against the parity goldens/Laravel behavior, fix the app's usage, never hand-patch the generated file. Mismatches that reveal real Nest-side shape bugs go back to the owning backend phase as fix tickets (list them in the ported log).
   c. Feature area builds + typechecks; run the area's dev flows against the Nest API (env-switched base URL) for a manual smoke.
   d. Delete the now-unused mirrored types in the same PR (no dead mirrors).
3. Drift alarm promotion: once all areas of a batch are done, admin's build depends on `@baxela/contracts check` (turbo dependency) so shape drift fails the app build.
4. Final pass after AH/AI: every area migrated, zero hand-mirrors left (grep-verified), full admin build/typecheck/lint green, and the admin runs end-to-end against Nest with a seeded DB.
5. If AG chose the socket client swap: confirm admin's realtime points use socket.io-client (AG did the surgical swap; verify nothing echo-shaped remains).

## Verification

- `grep` proves no local API-shape type mirrors remain (list of allowed exceptions: view models/derived UI types — document them).
- Admin dev server against Nest base URL: login → one flow per major area exercised manually by the owner; failures ticketed.

## Acceptance criteria

- [ ] All batches merged; drift alarm wired into admin build; zero dead mirrors.

## Ported log

(executing agent fills this in.)
