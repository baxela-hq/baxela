# Multi-Tenancy Phase 8 — Handoff to the implementing agent

> **SUPERSEDED (2026-12-03).** Phase 8 is complete: all five batches landed and were
> verified (security gate 11 passed / 52 assertions; admin/storefront untouched; `composer
> analyse` exit 0; SQLite 1731 passed / 16 skipped; PostgreSQL 1747 passed / 0 failed). The finished-phase record — batches, three deviations, and
> the gate findings — lives there (Implementation Record, Phase 8). This document remains
> only as the historical brief; the multi-tenancy plan is **implementation complete**.

You are implementing **Phase 8 (Infra, Bruno, docs, security gate)** — the final phase — of
`docs/plans/multi-tenancy.md` (§8 Phase 8) on branch `feat/multi-tenancy`. Phases 1–7 are done,
reviewed and pushed (HEAD at this brief: see `git log`). The whole platform is tenant-aware;
Phase 8 is the deployment/operations/documentation shell plus the plan's **final adversarial
security gate**.

Before writing code, read: this document; the plan's §8 Phase 8, §2.1 (three cross-tenant
rules), §3.1/§7 (host contract), §9.7 (rate limiting, machine audience, domain lifecycle),
and §10 rows **35–38, 54–55, 73**; the Implementation Record at the end of
`docs/plans/multi-tenancy.md` (**all phases, plus the open review items listed in the Phase 6
and Phase 7 sign-offs**); `apps/backend/AGENTS.md`; root `AGENTS.md` (module-graph rules).

## Ground rules

- The plan text is authoritative; deviations MUST be logged in the Implementation Record
  (end of `docs/plans/multi-tenancy.md`), Phase 8 section.
- Conventional commits, scope `backend`, `api`, `infra`, or `monorepo` (docs). Commit after
  every verified batch and push to `origin/feat/multi-tenancy`. The local `commit-msg` hook
  enforces the convention.
- Backend gates when touched: `docker compose exec -T app nice -n 10 composer analyse` exit 0,
  Pint on touched files, affected module suites; the full SQLite (`sh scripts/test.sh`) +
  PostgreSQL (`php scripts/test-pg.php 4`) planes once at phase end. **Never run the pgsql
  plane under pest `--parallel` on one shared database.** Work through Docker Compose; prefix
  heavy commands with `nice -n 10`.
- Do not change tenant-scoping behavior to make tests pass — the gate's job is to prove the
  existing behavior. A genuine gate failure is a finding to fix (and log), not a test to weaken.
- No frontend work (admin/storefront are done); no GitHub Actions checks (nothing is deployed).

## What exists today (do not rebuild)

- `Modules/Tenant/tests/Feature/` has per-concern isolation tests (HelperTrait:
  `createTenant`, `addMembership`, `pendingDomain`, `superAdminUser`, …) — reuse them.
  The gate is a **new consolidated adversarial suite**, not a rewrite of those tests.
- `core.tenancy.fallback_hosts` defaults to `localhost,127.0.0.1`; production-like means
  **empty** (`TENANCY_FALLBACK_HOSTS=`) with `app.env=production`-equivalent behavior.
- `TenantDatabaseSeeder` (default store + loopback domains) and `StorefrontHostsSeeder`
  (a.localhost/b.localhost for the two-host proof) exist in `Modules/Tenant/database/seeders/`.
- `auth:sync-permissions` creates missing permission rows but **never prunes** — see Batch 5.
- Bruno lives in `api/bruno/` (one folder per module, `environments/Local.bru` with
  `baseUrl`/`token`/`cartToken` vars); request files are plain `.bru` with
  `auth:bearer { token: {{token}} }`.
- Runbook pattern to follow: `docs/runbooks/postgres-operations.md`.

## Your work, in order

### Batch 1 — The final adversarial security gate (rows 35–38, 54–55, 73)

The plan's closing acceptance: an **automated adversarial suite** asserting cross-tenant
access is denied for every resource class, run against a production-like config (empty
fallback host list).

- Location: `apps/backend/Modules/Tenant/tests/Feature/Isolation/` (e.g.
  `SecurityAcceptanceGateTest.php` — split into focused files if clearer). It runs on BOTH
  planes like every feature test.
- Production-like config inside the test: `config(['core.tenancy.fallback_hosts' => ''])`
  (and ensure no fallback resolution happens) so an unknown host gets the 404 envelope,
  never the default store. Assert that explicitly (row 5 semantics under the gate config).
- For each resource class, with two tenants A and B seeded, attempt B-tenant access to A's
  resources and assert denial (403/404 envelope, never A's data):
  - **Products/categories** (rows 35–38 sweep): list, fetch-by-id, update, delete.
  - **Orders/payments**: order lookup by code (the §6.9 contract), payment credentials
    (row 25 semantics re-asserted), idempotency keys.
  - **Customer address book** (row 73, §2.1's three rules): own book readable in any store;
    another customer's never; staff see only their store's `order_addresses` snapshots.
  - **Media and exports** (row 37): export artifact of A downloaded under B → denied;
    media keys per-store (`media/{tenant_id}/…`).
  - **Private realtime channels** (row 35): cross-tenant subscription by changing the
    identifier in the channel name → denied by the broadcasting auth endpoint.
  - **Background-job records**: queued-job rows of A not visible to B's admin surfaces.
  - **Search results** (row 55): identical slug/SKU in A and B; search under A returns only
    A's product; `total` counts A only.
  - **Document files** (row 54): store A's PDF requested under store B → denied.
- Adversarial vectors to include at least once each: forged `X-Tenant-Id` without
  membership; `X-Forwarded-Host` spoof on a user route; `Host` override to another store's
  domain; suspended-tenant request; machine token issued for store A used against B's
  machine route; membership revoked mid-session (row 33 semantics).
- **Carried review items to close:**
  - Phase 6 sign-off: `PaymentInitiateInput::return_origin` is client-supplied and only
    scheme/host-parsed, unmapped from HTTP today. Add a gate test that pins the CURRENT
    behavior (internal callers only). If — and only if — you find it HTTP-exposed anywhere,
    constrain it to the tenant's verified domains and log the deviation.
  - Phase 7 deviation 7: assert `auth:sync-permissions` creates no permission row for
    `api.core.admin.extensions.*` after a fresh sync (regression-locks the row-62 mechanism).
- Gate green = the phase's centerpiece. If a denial is missing, fix the leak, log it in the
  record as a finding + fix, and re-run both planes.

### Batch 2 — .env examples, compose/nginx docs

- Root `.env.example` AND `apps/backend/.env.example` gain:
  - `TENANCY_FALLBACK_HOSTS` (dev default `localhost,127.0.0.1`; **production: empty** —
    unknown hosts 404) and `TENANCY_CENTRAL_HOSTS` (dev: empty; set only where the admin
    API is served host-less), with comments explaining both.
  - `TENANCY_DOMAIN_COOLING_OFF_DAYS`, `TENANCY_DOMAIN_VERIFICATION_TTL`,
    `TENANCY_MAX_TENANTS_PER_USER`, `TENANCY_SUBDOMAIN_BASE` documented (they already have
    config defaults — env examples are for discoverability).
  - Payment return-URL vars (`NOWPAYMENTS_SUCCESS_URL`, `NOWPAYMENTS_CANCEL_URL`,
    `…_IPN_CALLBACK_URL`, and the other drivers' equivalents) marked
    **test/non-production fallback only** — production return URLs resolve from the tenant's
    verified domain (`PaymentReturnUrl`), env is never used in production.
- Dev `*.localhost` documentation: a short section (compose docs or the runbook's dev
  section) explaining how `a.localhost`/`b.localhost` work on the dev stack — browser
  resolves `*.localhost` to loopback automatically, the storefront container serves any
  host, the API is reached at `localhost:8085`, and nginx/`server_name` already passes
  `Host` through unchanged. Note `curl --resolve` for API-side host tests.
- Scope `infra` or `backend` per commit.

### Batch 3 — Bruno collections (scope `api`)

- `api/bruno/environments/Local.bru`: add `tenantId` (numeric, for the admin
  `X-Tenant-Id` header), `tenantAId`/`tenantBId` if clearer, and `tenantHost`
  (`a.localhost` — for the public `X-Tenant-Host` header) with a short comment block
  explaining the §7 contract (which header is allowed on which audience).
- New `api/bruno/Tenant/` module folder following the existing per-module layout:
  - `Tenant/Admin/`: tenants CRUD + suspend/activate, domains
    attach/challenge/verify/release, memberships
    list/invite/activate/suspend/transfer-ownership/roles-sync/remove. Admin requests
    carry `X-Tenant-Id: {{tenantId}}` (except the tenants.* platform routes, which work
    with or without it — match what Phase 7 proved).
  - `Tenant/Onboarding/`: `POST {{baseUrl}}/api/v1/onboarding/tenants` — **no
    X-Tenant-Id header** (onboarding audience; document why in the request's docs block).
  - `folder.bru` meta files matching the existing convention.

### Batch 4 — backend AGENTS.md tenancy section + roadmap + module graph

- `apps/backend/AGENTS.md`: a new "Multi-Tenancy" section (concise, pointing at the plan
  for depth) covering: when a model gets `TenantScopedTrait` (store-owned tables only —
  §4.4's classification is the source of truth); `CentralOperations` registry rules
  (registered operation + authorized caller + reason; never `MODE_CENTRAL` ad hoc); the
  global/installation-level table list (no tenant scoping); the composite-FK rule for
  intra-module references (§4.3); console run modes (§6.7.2 — every new command declares
  one in `core.tenancy.command_modes`); `TenantWriteStamp::tenantIdForWrite()` /
  `TenantQueryScope` allowlist rules for raw query-builder chains; the §7 host contract
  one-liner.
- `docs/PLATFORM_GAPS_ROADMAP.md`: re-check the gap register against the now-tenant-aware
  code and tick/annotate what multi-tenancy delivered or changed (e.g. per-store concerns
  that are now closed); keep it honest — tenancy was tracked in its own plan, so this is
  cross-reference notes, not a rewrite.
- Regenerate the module graph — required, a new admin feature area (`features/tenants`)
  and backend endpoints landed in Phase 7: `python3 scripts/generate-module-graph.py`
  (needs the codegraph CLI: `pnpm add -g @colbymetenry/codegraph`). Commit separately as
  `docs(monorepo): regenerate module dependency graph`.

### Batch 5 — Tenant operations runbook (scope `monorepo`)

- `docs/runbooks/tenant-operations.md`, following `postgres-operations.md`'s operator
  voice. Must cover:
  - **Provisioning & deploy**: production deploy MUST run
    `php artisan db:seed --class='Modules\Tenant\Database\Seeders\TenantDatabaseSeeder'`
    (the platform fails closed without the default tenant); the onboarding quota knobs;
    `TENANCY_SUBDOMAIN_BASE`.
  - **Suspension** (`tenants.suspend` semantics: storefront closed, staff 403, super-admin
    retains access) and **deletion** (soft-delete default; permanent deletion is the
    super-admin central action with reason + retention window).
  - **Domain lifecycle** (§9.7): attach → challenge (one-time token, 48h TTL) → verify →
    release + cooling-off (7d default); DNS-rebinding protections are automatic — the
    operator contract is just "serve the token at
    `https://{domain}/.well-known/baxela-verification.txt`".
  - **Permission hygiene** (Phase 7 deviation 7, now owned here): after deploying Phase 7+,
    an installation that ran `auth:sync-permissions` on an older tree must delete stale
    `core.admin.extensions.*` permission rows (`auth_permissions`) — sync does not prune.
    Include the exact SQL/artisan check.
  - **Rate-limit tuning** (tenant-aware limiters keyed `tenantId:ip`) and **search
    reindex** (`catalog:reindex` per-tenant semantics; the nightly backstop).
  - A **deploy checklist** tying it together (seed → sync-permissions → prune check →
    fallback-hosts empty → security gate green).

## Acceptance (§8 Phase 8)

- Fresh-clone bootstrap: `docker compose up -d` + seeders serve a working default-tenant
  storefront + admin with zero tenant configuration.
- Security gate green on both planes under the production-like (empty fallback) config —
  rows 35–38, 54–55, 73 all asserted by the new suite; the two carried review items closed.
- `.env` examples, Bruno collection, AGENTS.md section, roadmap notes, runbook, and the
  regenerated module graph all landed; every deviation logged.

## Final steps

- Update the Implementation Record: Phase 8 section with per-batch notes, findings from
  the gate (if any leaks were found and fixed, describe them), deviations, and the full
  verification output (analyse + both planes).
- Mark this brief SUPERSEDED at sign-off (the Phase 4/6/7 pattern).
- Update the plan's status header: implementation **complete** (Phases 1–8) — this closes
  the multi-tenancy plan.
