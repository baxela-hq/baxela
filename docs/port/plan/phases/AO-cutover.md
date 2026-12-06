# Phase AO — Cutover & decommissioning

Written against MASTER v0.3 · Track: Cutover · **Executor: owner + agent together** · Depends on: ALL phases (A–AN) · Parallel with: nothing — this is the end

## Goal

Prove parity everywhere, switch the frontends to NestJS as their API, freeze and retire Laravel, and leave the monorepo telling the truth about its new architecture. Nothing is deployed publicly yet (locked decision), so "cutover" = the dev/repo cutover that makes NestJS the backend of record.

## Gate checklist (all must pass, in order)

1. **Parity matrix:** every module's golden-master matrix green in one run (`pnpm parity:check` full) — zero DIFF, zero unexpected SKIP.
2. **OpenAPI diff clean (OQ-12):** Nest swagger vs Laravel Scramble baseline — the accepted-diff list from I is EMPTY (no missing paths/schemas).
3. **DDL parity:** `pnpm parity:schema` — zero unexplained diffs across all 23 modules' tables.
4. **Bruno:** the full collection (the Bruno directory, re-scoped `api-collections` per OQ-1) green against NestJS (not just per-module smokes).
5. **Frontends:** admin + storefront run against Nest base URLs (AJ/AK end-states); owner walks the full admin checklist + storefront buy-flow.
6. **Test suites:** `pnpm -r test` green (AL–AN suites); `composer test` green on frozen Laravel (proof the reference stayed healthy, and the freeze point is sound).
7. **Extension lifecycle fixture** (AH) green on the final build.
8. **Docs truth pass:** regenerate `docs/module-dependency-graph.html` (`python3 scripts/generate-module-graph.py`, codegraph rebuilds the index) — commit per repo convention `docs(monorepo): regenerate module dependency graph`; update root `AGENTS.md` + `README` (backend = `apps/api`; port-plan pointer), retire backend-specific sections that no longer apply (PHP-FPM runtime notes etc.); `apps/api/AGENTS.md` final review.

## Cutover steps

9. **Production packaging:** `infrastructure/docker/develop/api` hardened; production stack entries (`docker-compose.prod.yml` + `infrastructure/docker/production/api`: multi-stage build, non-root, healthcheck, nginx frontend role for static/rate-limit if that's the prod shape); document ops notes mirroring the PHP stack's READMEs.
10. **Observability (OQ-11, resolved in round 1):** Sentry was wired env-gated in D/E — here we VERIFY it (error capture on a deliberate probe, env gate off in dev) and finalize pino transport config for prod; no new wiring.
11. **Laravel freeze tag:** tag the current main as `laravel-v1-final` (the exact parity baseline all goldens were recorded against — record the hash in MASTER §12 too).
12. **Decommission:** remove Laravel from the dev stack (`app`/`queue`/`reverb` services, php mounts) in the same change the frontends' default base URLs flip to Nest; move `apps/backend` to `legacy/backend` (or keep in place behind a flag — owner decision, record it); `baxela` database becomes read-only reference, `baxela_nest` becomes the dev DB of record (optionally renamed).
13. **Final commit(s):** `feat(infra): nest api production stack`, `chore(monorepo): cutover — laravel retired to legacy`, plan MASTER bumped to v1.0-executed with the completion table filled.

## Verification

- After cutover: fresh clone → `docker compose up -d` → one-command seed (AF) → admin+storefront work against Nest with zero Laravel containers running.
- Freeze table in MASTER §12 complete: all 23 modules with freeze hashes and ported-phase links.

## Acceptance criteria

- [ ] All 8 gates green, recorded in the ported log with run artifacts (parity report, openapi diff, schema diff, Bruno summary).
- [ ] Cutover steps 9–13 complete; v1.0-executed MASTER committed.

## Ported log

(executing owner+agent fill this in.)
