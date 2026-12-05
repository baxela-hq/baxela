# Phase G — Parity harness & seed infrastructure

Written against MASTER v0.1 · Track: Verification · Executor: agent · Depends on: D (workspace), B (route inventory) · Parallel with: E/F — deliberately: harness exists before the pilot needs it

## Goal

Build `packages/parity`: the golden-master harness that replaces per-module test porting (locked decision #10). Modes: `record` (capture Laravel responses), `replay` (run same requests against NestJS), `diff` (normalized comparison + report). Plus the DDL schema-diff gate. Laravel is the oracle; NestJS must match within an explicit normalization allow-list.

## Design

- **Spec format** (`packages/parity/specs/<module>/<area>-<entity>.json`): `id`, `module`, `request` {method, path, query, headers (X-Tenant-Host/X-Tenant-Id/X-Cart-Token as needed), body}, `auth` {mode: none|super-admin|admin:<perm>|user:<fixture-role>}, `seedFixtures`: [{type: seeder-class-or-fixture-id}], `captures`: single request or a short scripted flow (login → act) for stateful behavior, `notes`.
- **Auth handling:** per side, harness performs real logins via the auth endpoints with seeded actors (Laravel actors exist via seeders; Nest actors appear once K lands — specs requiring auth carry `"requiresPhase": "K"` and are skipped until then; the harness prints a skipped-report, never silently passes).
- **Recording store:** `packages/parity/goldens/<module>/<spec-id>.json` — response status + headers-of-record (subset) + body. Committed to git (they are the contract).
- **Normalizers** (each opt-in per spec, listed in the spec): `timestamps`, `ids` (replace ULIDs/bigints with placeholders in configured paths), `tokens`, `fileUrls`, `sortArraysByKey:<key>`, `regen-values` (e.g. OTP codes). Everything else must match exactly — status codes, envelope, error codes, message keys, pagination meta numbers.
- **Report:** `pnpm parity:check --module=x` → exit-code-usable summary (spec-id: PASS/DIFF/SKIPPED/ERROR) + unified diff files under `packages/parity/.runs/` (gitignored).

## Steps

1. Scaffold workspace package `packages/parity` (tsx runner, no server; reads env: `LARAVEL_BASE_URL`, `NEST_BASE_URL`, actor credentials).
2. Implement spec loader + recorder (against running Laravel dev stack: `docker compose up -d` + canonical reseed from `apps/backend/AGENTS.md`) + replayer + differ + normalizer engine + report.
3. Write 8–10 bootstrap specs against Laravel-only endpoints that already exist (health analog, Core reference-data reads, one validation-error case, one auth-error case, one paginated list) — record goldens. Replay against Nest for the Core endpoints ported in F — these become the first green rows.
4. **DDL schema-diff gate:** `pnpm parity:schema` compares `information_schema` (tables, columns w/ types+nullability+defaults, FKs, indexes) between `baxela` and `baxela_nest`; allow-list file for known-missing-not-yet-ported tables (everything except Core reference tables initially). Output: missing/extra/changed table-and-column report, exit-code-usable.
5. Tag the Bruno collection (`api/bruno`) per module (folder tags or a mapping file) so `pnpm parity:bruno --module=x` runs only that module's requests against a chosen base URL env (bruno CLI; keep it a smoke level — goldens stay the source of truth).
6. Document the harness in `packages/parity/README.md` + `apps/api/AGENTS.md` ("authoring specs" section: one spec per route family + one per error family; how to add normalizers; forbidden: normalizing away a real diff without a logged reason in the spec's `notes`).
7. Wire turbo task `parity`. Commit: `feat(infra): parity golden-master harness + schema diff gate` (scope per OQ-1 outcome).

## Verification

- Bootstrap specs: record → replay → all PASS against F's Core endpoints; intentionally break one Nest response in a scratch branch → DIFF is loud and precise.
- Schema gate: reports exactly the not-yet-ported tables as MISSING(allowed), nothing spurious.

## Acceptance criteria

- [ ] Spec/golden/normalizer engine complete with README.
- [ ] Bootstrap specs green; schema gate + bruno tags wired.
- [ ] The "requiresPhase" skip mechanism proven (auth specs skip pre-K).

## Handoff notes

H authors Contact's full spec matrix using this harness; every later module phase ends with its matrix green.

## Ported log

(executing agent fills this in.)
