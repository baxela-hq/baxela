# Phase G — Parity harness & seed infrastructure

Written against MASTER v0.3 · Track: Verification · Executor: agent · Depends on: D (workspace), B (route inventory) · Parallel with: E/F — deliberately: harness exists before the pilot needs it

## Goal

Build `packages/parity`: the golden-master harness that replaces per-module test porting (locked decision #10). Modes: `record` (capture Laravel responses), `replay` (run same requests against NestJS), `diff` (normalized comparison + report). Plus the expanded DDL schema-diff gate. Laravel is the oracle; NestJS must match within an explicit, safety-bounded normalization allow-list.

## Design

- **Spec format** (`packages/parity/specs/<module>/<area>-<entity>.json`): `id`, `module`, `request` {method, path, query, headers (X-Tenant-Host/X-Tenant-Id/X-Cart-Token as needed), body}, `auth` {mode: none|super-admin|admin:<perm>|user:<fixture-role>|machine:<abilities>}, `seedFixtures`, `captures` (single request or scripted flow), `requiresPhase` (skip-until marker per MASTER §5 step 14), `notes`.
- **Auth handling:** real logins per side with seeded actors; specs needing auth/machine/tenancy carry `requiresPhase` markers and are skipped-with-report (never silently passed). Machine-actor support (R1-10) from F's token infra. **Capability registry (R2-05):** the harness maintains `packages/parity/capabilities.json` — the set of completed phases/capabilities, updated as each phase closes; `requiresPhase: X` resolves against it, so a spec authored AFTER X completed runs immediately (never a stale skip), and a completing phase triggers a **global sweep** of every spec waiting on it (K unskips all `requiresPhase: K`; Y unskips all `requiresPhase: Y`; …). AO's gate asserts the registry leaves zero unresolvable skips.
- **Recording store:** `packages/parity/goldens/<module>/<spec-id>.json` — status + headers-of-record (subset) + body. Committed (they are the contract). **The recorder redacts secrets before writing goldens**: Authorization headers, cookies, OTP/token values (assert their structure/shape, never store raw values).
- **Normalizers — safety rules (R1-12).** Each opt-in per spec, each with a rule:
  - `ids`: replace only via **stable fixture mappings** (fixture-id → placeholder) so cross-entity identity relationships are still verified; free-text numeric masking is forbidden.
  - `timestamps`: only explicitly named fields, never whole-object.
  - `fileUrls`: preserve tenant segment + object path; normalize only the host/scheme.
  - `sortArraysByKey`: only for semantically unordered collections (justified in `notes`).
  - `tokens`/`regen-values` (OTP): never store raw; verify via separate delivery/expiry/consumption specs.
  - Everything else matches exactly — status, envelope, error codes, message keys, **pagination meta (`current_page`, `last_page`, `per_page`, `total`) never normalized**.
- **Binary specs:** first-class response representation: status, content-type + disposition, content-length, **SHA-256**, and optional decoded comparison. Images: pixel-level comparison where encoders differ (sharp vs intervention). PDFs: extracted text/metadata + rendered-page comparison, not byte equality. Export artifacts (AD): size-tolerant structural compare.
- **Fixture lifecycle:** every run starts from **deterministic seeded state** (fresh reseed or per-run fixture reset); no run depends on a previous run's database residue.
- **Report:** `pnpm parity:check --module=x` → exit-code-usable summary (PASS/DIFF/SKIPPED/ERROR) + unified diffs under `packages/parity/.runs/` (gitignored).

## Steps

1. Scaffold workspace package `packages/parity` (tsx runner; env: `LARAVEL_BASE_URL`, `NEST_BASE_URL`, actor credentials).
2. Spec loader + recorder (running Laravel dev stack + canonical reseed) + replayer + differ + normalizer engine (with the safety rules enforced in code, not convention) + report.
3. Bootstrap specs against existing endpoints: health analog, Core reference reads, validation-error case, auth-error case, paginated list **family: page 1, page 2, empty result, invalid filter, sort variants, per-page boundaries**, and the standard **error-family set per module: 400/401/403/404/409/422/429/500** (one representative each where the module produces them). Record goldens; replay against F's Core endpoints.
4. **DDL schema-diff gate (expanded, R1-04):** `pnpm parity:schema` compares `baxela` vs `baxela_nest` across: tables, columns (types/nullability/defaults), FKs (incl. composite tenant FKs), indexes **and partial-unique-index predicates**, **CHECK constraints**, **triggers + trigger functions** (tenant-immutability set), **sequences + ownership**, **enum types**, and relevant **views/functions**. Allow-list file for not-yet-ported objects with written reasons; the gate must fail on a dropped trigger even when tables/columns match.
5. Bruno collection tagging per module → `pnpm parity:bruno --module=x` (smoke level; goldens stay authoritative).
6. Document in `packages/parity/README.md` + `apps/api/AGENTS.md`: spec authoring (one per route family + one per error family), normalizer safety rules, binary spec authoring, fixture lifecycle, and the forbidden move — normalizing away a real diff without a logged reason in `notes`.
7. Turbo task `parity`. Commit `feat(infra): parity golden-master harness + expanded schema gate`.

## Verification

- Bootstrap matrix green incl. the pagination family + error families; break one Nest response in a scratch branch → DIFF is loud and precise; a raw secret never appears in any golden file (grep-audited).
- Schema gate: reports not-yet-ported objects as MISSING(allowed) and nothing spurious; **dropping one trigger on the Nest side in a scratch branch is caught**.
- requiresPhase skip mechanism proven (auth + machine specs skip pre-K).

## Acceptance criteria

- [ ] Engine + safety-bounded normalizers + binary representation + deterministic fixtures complete.
- [ ] Expanded schema gate proven on triggers/partial indexes.
- [ ] Bootstrap matrix green; README/AGENTS updated.

## Handoff notes

H authors Contact's full matrix; every module phase ends green. F depends on the trigger comparison existing early.

## Ported log

(executing agent fills this in.)
