# Phase H — Contact pilot (calibration)

Written against MASTER v0.3 · Track: Pilot · Executor: agent · Depends on: E, F, G · Parallel with: I (I starts during H's tail)

## Goal

Execute the full per-module loop (MASTER §5) on the smallest real module — Contact (1,408 prod LOC, 13 controllers, 11 actions, 2 models, 2 migrations, 4 requests, 13 routes) — and calibrate: amend the loop, the phase-file template, and effort estimates before 20+ module phases fan out. Everything learned here is written down; later phase files inherit it by reference.

Laravel source: `apps/backend/Modules/Contact/**`. Read `docs/plans/` for any contact-related notes (none expected).

## Steps

1. Loop step 0 (pre-flight) exactly as written; log drift vs the 2026-12-05 numbers in this file.
2. Loop steps 1–13 for Contact in order. Known shape (verify while reading): public contact-submit endpoint, admin inbox read/manage, contact messages storage; audience split public/admin. Port mapping:
   - `Schemas/*Schema.php` constants → colocated in `modules/contact/entities/*.entity.ts`; `Schemas/Module.php` → `modules/contact/module.ts` (ADR-013)
   - 2 migrations → entities + TypeORM migrations (tenant-scoped tables per §4.4 classification — check Contact's tables there)
   - 4 requests → shared-per-entity DTOs (fixed-shape, `sometimes` ban)
   - `ErrorCodeEnum` + exceptions + `lang/en/errors.php` → error enum + `exceptions/lang/errors.ts`
   - 11 actions → action services; 13 invokable controllers → thin controllers (identical paths/names/status codes)
   - Transformers → mappers; events (if any) → contract/module events
   - Seeders (reference vs demo split) + `SEED_ORDER` registration
   - **Transfer (R2-04):** Contact IS a standard participant — port `ContactTransfer` in THIS phase (loop step 11b); AD only orchestrates later.
3. Loop step 14: author the FULL parity spec matrix for all 13 routes — happy path per route family + validation errors + auth/permission denials + not-found + tenant-scope behavior (wrong-tenant read). **Skip/unskip rule (R1-05):** H runs before J/K, so specs needing authentication or resolved-tenancy are still authored and their goldens recorded, but marked `requiresPhase: K` and skipped-with-report; K's global sweep unskips and verifies them. Iterate Nest until the public/unauthenticated matrix is green.
4. Loop step 15: swagger decorators complete; contracts regen will be wired by I — here, export the swagger JSON and confirm Contact paths render.
5. Loop step 16: ported-log + freeze Contact in MASTER §12.
6. **Calibration deliverables (the real output):**
   - `docs/port/plan/_templates/module-phase-template.md` — the reusable per-module phase skeleton derived from this run (header block, port-mapping table, loop checklist with pointers, parity-matrix skeleton).
   - Loop amendment proposals for MASTER §5 (anything awkward, missing, or out of order — with evidence). Owner approves → MASTER bumps a MINOR version.
   - Effort calibration: hours, agent-turns, and tokens spent; a per-100-LOC projection for M/L modules. Update MASTER §9 size estimates if materially off.
7. Commit(s): `feat(api): contact module port` + `docs(port): pilot calibration — loop amendments + template`.

## Verification

- Public/unauthenticated parity matrix for Contact green (recorded goldens vs Nest replay); protected specs recorded + marked `requiresPhase: K` (skipped-with-report, unskipped in K).
- `pnpm -r build && typecheck && lint` green; `pnpm parity:schema` shows Contact tables matching (allow-list shrunk).
- Bruno `--module=contact` smoke against Nest green.

## Acceptance criteria

- [ ] Contact fully ported & frozen; public matrix green; protected specs staged for K.
- [ ] Template + calibration report committed; MASTER amended if needed.
- [ ] Owner sign-off on the amended loop before any further module phase starts.

## Ported log

(executing agent fills this in.)
