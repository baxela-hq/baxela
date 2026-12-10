# Phase J — Tenant module

Written against MASTER v0.3 · Track: Platform α · Executor: agent · Depends on: I · Parallel with: M/N/P data-layer prep (their tenancy runtime comes from F; only route-level work needs J's middleware final)

## Goal

Port the Tenant module (3,591 prod LOC, 20 controllers, 18 actions, 5 models, 6 migrations, 5 requests, 20 admin routes + `onboarding` routes): tenant/domain/membership/language/currency management, the TenantGateway implementation, membership-based identification, host/domain resolution, CentralOperations concrete registry, store provisioning, and the tenant-neutral onboarding surface. This makes tenancy real end-to-end.

Laravel source: `apps/backend/Modules/Tenant/**` (incl. `routes/api/onboarding.php`), `docs/plans/multi-tenancy.md` §2.1, §3.1–§3.3, §4.1/§4.4, §6.5 (execution boundaries), §6.7, §7 (host contract), tenant interfaces in B's gateway catalog.

## Steps

1. Loop 0–13 with this port mapping:
   - Tables (installation-level, no tenant scope per §4.4): `tenant_tenants`, `tenant_domains`, `tenant_memberships`, `tenant_languages`, `tenant_currencies` → entities + migrations, DDL parity.
   - **Identification finalization (R1-02/R1-05):** wire F's Stage-2 resolver against the real tables — `X-Tenant-Id` (admin audience; existence + status check; **authorization happens later, in K**), `X-Tenant-Host` (public+user), `Host` → `tenant_domains` lookup, fallback hosts (§3.3), 404 `core::errors.tenant_not_found`. Admin default selection may read the principal (memberships) via F's pre-auth resolver — identification grants nothing. Unknown-host/unknown-id/membership-missing error parity (codes/status).
   - **`onboarding` audience routes:** port `routes/api/onboarding.php` — tenant-neutral provisioning (MODE_INACTIVE throughout, allowlisted routes only, user still authenticated where applicable).
   - `TenantGateway` impl: active languages/currencies for the current tenant (the read every i18n module uses).
   - CentralOperations: port every registered operation (registry from F) with handlers, authorized callers, mandatory reasons (§6.5).
   - Store provisioning flow (create tenant + owner membership + defaults): transactional; `SeedsDefaultTenant` equivalent.
   - All 20 admin/super-admin routes — identical paths/names/permissions.
2. Loop 14 — parity matrix: per-route happy/error families PLUS tenancy-specific: wrong membership on `X-Tenant-Id` (403 parity), unknown host (404/400 parity), onboarding tenant-neutral behavior (no tenant resolution, no leakage), language/currency CRUD validation, CentralOperations authorization (non-authorized caller rejection), host+id conflicts, context reset between consecutive different-tenant requests.
3. Loop 15–16 (contracts regen + freeze).

**Gate note — RESOLVED (round 1, option (a) locked; do not re-decide):** J's admin routes require authentication, which lands in K. J implements ALL data + middleware + identification now; authenticated controller specs are authored and goldens recorded here but marked `requiresPhase: K`. **K's first act is to unskip and verify J's authenticated specs** (plus H's). J is complete when its unauthenticated + onboarding matrices are green.

## Verification

- Unauthenticated + onboarding matrices green; authenticated families recorded and staged for K.
- `parity:schema` allow-list shrinks by the 5 tenant tables; Bruno `--module=tenant` smoke on available routes.
- Middleware behavioral table (host→tenant, id+membership, onboarding neutrality, MODE_INACTIVE, central ops) reviewed against `multi-tenancy.md` §3/§7 by the owner.

## Acceptance criteria

- [ ] All steps above incl. onboarding routes; freeze recorded; authenticated specs staged for K.

## Handoff notes

K adds authentication + `AuthorizeTenantAccess` (§3.2) and unskips J/H specs. X consumes the `{tenantSlug}` webhook mechanism finalized in F+J.

## Ported log

**PARTIAL — not complete.** Executed 2026-12-10 on `port/j-tenant` @ `a62edca4` (off `main` @ `961a1187`). Freeze hash: `961a1187`.

- **Pre-flight:** inventory matches the phase file exactly (3591 prod LOC, 20 ctrl, 18 actions, 5 models, 6 migrations, 5 requests, 3 transformers, 20 routes, → Core); no drift.
- **Done:** the 5 tenant tables (entity + migration, byte DDL parity incl. the two `tenant_domains` partial-unique indexes and all FK/check names); `parity:schema` PASSED with the 5 allow-list entries removed (~80 cascaded findings). Real **`TenantGateway`** + **`StoreSelectionGateway`** registered (boot: `TenantGateway: real, StoreSelectionGateway: real`); the pre-J `DevDefaultTenantGateway` retired. Identification verified end-to-end against both oracles: unknown host → 404 `core.tenant.not_found {reason: unknown_host}` and unknown `X-Tenant-Id` → 404 `{reason: unknown_tenant_id}`, byte-identical to Laravel. Default-tenant seeder (tenant + loopback domains) + the full tenant error catalog (14 module codes byte-identical; the 6 numeric status strings are core-level). Kernel change: `TenantGateway` interface made async (guard/`TenantContextService.tenant()` await accordingly); `platformTier()` on the metadata entities.
- **Not done (deferred):** all 20 admin controllers/actions/DTOs/mappers; memberships (7) and onboarding (1) — the latter two genuinely blocked on K's `AccessGateway` (verified in review: only 5 of the 22 actions reference it — 4 membership + ProvisionTenant); domain challenge/verify (fetcher); the CentralOperations concrete registry/handlers; the full admin/onboarding parity matrix and auth'd goldens (none staged); Bruno tenant smoke. Consequently the module is **not frozen**.
- **Verification this run:** `parity:check` PASS 17 · DIFF 0 · SKIPPED 27 (2 new Tenant identification specs green); `parity:schema` PASSED; `contracts check` up to date; `openapi-diff` 0 blockers/453 (Tenant ops remain accepted-missing because no controllers were added); `api` typecheck+lint green; `pnpm build` 4/4.
- **Leftover for K / follow-up (J.2):** implement the admin + membership + onboarding controllers/actions against K's `AccessGateway` and `AuthorizeTenantAccess` (§3.2); port the CentralOperations handlers; unskip and verify the admin/onboarding matrices; retire the Tenant `missing-path` entries in `openapi-accepted-diffs.json`; seed owner memberships/roles.

## Senior review addendum (2026-12-10, code @ cc58b6e9)

Every gate claim re-verified green (parity 17/0/27, schema, openapi-diff 0/453, contracts hash `d8cd5e3f…`, typecheck/lint). DDL manually cross-checked against the live oracle: partial uniques, FK cascade + constraint names, zero tenant triggers, seeded rows byte-match the Laravel seeder output. Identification matrix verified live — the golden's 404 comes from the IP-literal Host refusing resolution (§7 contract; both stacks agree across the host/X-Tenant-Host matrix). The bare-curl 500 on Laravel is an HTML-rendering quirk of this JSON-only error when no `Accept: application/json` is sent — oracle-side footnote, not drift.

Fixed in review (`cc58b6e9`):
1. **`membershipsFor` contract widened** — Laravel returns `{id, slug, name, domains[]}` (verified domains, primary first, for the K-era admin switcher); the F-era `{id, slug}` shape was kept. Interface now carries `TenantMembershipSummaryDto`; impl fetches per-store verified domains.
2. **Built-in default snapshot `domains: []`** — Laravel's DTO defaults to no domains; the port invented `['localhost']`. No consumer depended on it.
3. **Laravel `TenantGateway::read()` forgiveness ported** — outside production, a missing tenancy table reads as "no rows" (PG 42P01 / MySQL 42S02 / SQLite wording) instead of a 500, so an unmigrated dev checkout serves the built-in default. Protection boundary mirrors Laravel's (`snapshotOf`'s own queries stay unprotected, as in the source).

Verdict on completeness: **J is partial per its own locked gate note.** The AccessGateway blocker is real for onboarding + 4 membership actions only; the tenant CRUD (7), domain list/attach/release (3), membership activate/suspend/remove (3), and challenge/verify (2) routes had no such blocker and were portable now (H staged the same way). The module is not frozen; a J.2 completion pass is required before K. Process note: the agent wrote a canonical `apps/api/.env` into the owner's main checkout (gitignored, content identical to the canonical dev env — benign, flagged by the agent itself).
