# Phase AI — Builder module port (gated)

Written against MASTER v0.2 (round-1 correction R1-15: +Q dependency — Builder consumes CatalogGateway, implemented in Q; ports BEFORE AH) · Track: Final · Executor: agent · **Gate: template-builder v1 is feature-complete in Laravel and frozen (owner declares).** Depends on: Q (CatalogGateway), M, N, T (its import deps) + W, Y for integration specs · Parallel with: AJ/AK batches; **before AH**

## Goal

Port the Builder module — the template/block editor backend. Measured 3,502 prod LOC on 2026-12-05 but **actively growing** (phase A–H Laravel work ongoing on `feat/template-builder`); this phase RE-MEASURES and re-sizes before starting. The root `contracts/` directory (bindings, blocks, fixtures, rich-text.json) is canonical data shared by design — Nest reads the same files, it does not fork them.

Laravel source: `apps/backend/Modules/Builder/**` (incl. module-root files: `binding-manifests.php`, `block-manifests.php`, `rich-text.php`), root `contracts/**`, `docs/plans/template-builder*.md` (plan + phase-A handoffs/reviews — read all), `Modules/Builder/tests/**` and the golden fixtures (recent commits: "golden fixtures", "binding budget E/N/W series") — tests here are RICH spec material; read them even though the no-tests decision stands for ported code.

## Steps

1. **Pre-flight re-measure:** inventory script + read all `docs/plans/template-builder*.md`; write the delta report vs 2026-12-05; re-scope this phase file (update steps below as needed) and get owner sign-off on the re-sized phase before executing.
2. Loop 0–4: builder tables (templates, layouts/blocks as modeled), entities, DDL parity; canonical `contracts/` loaded from the same repo-root path (compose mount equivalent for the api service).
3. **Validation layer:** port `Layout/DocumentValidator`, `RichTextValidator`, `BindingQueryValidator` against the canonical rich-text.json schema — these are correctness-critical; build the parity matrix from the golden fixtures (the repo's own E/N/W binding-budget fixtures + ProbeSeeder outputs are pre-made golden masters — use them as harness specs directly).
4. **Bindings system:** `BindingBudget`/`BindingBudgets`/`BindingResolver`/`BindingProviderTimeout` — port semantics exactly (budgets, timeouts, resolution order).
5. Templates CRUD + `CreateTemplateFromPage` flow (Content integration via gateways), block/manifest sync commands (`SyncManifestsCommand`, `GenerateBindingFixturesCommand` — coordinate with AF's catalog), builder test-worker middleware header behavior.
6. Routes (9 measured) via loop 5–13; events + Catalog/Content/Discount/Media gateway consumers per B's catalog (re-extracted).
7. Loop 14 matrix: golden-fixture-driven validation specs (valid/invalid documents, budget exhaustion, timeout), template CRUD + from-page flow, manifest sync idempotency.
8. Loop 15–16.

## Verification

- Parity matrix green incl. all golden fixtures passing both sides; canonical contracts dir untouched (read-only from Nest).

## Acceptance criteria

- [ ] Re-sized phase approved; validators + bindings ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
