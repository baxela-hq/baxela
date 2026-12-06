# Phase J — Tenant module

Written against MASTER v0.2 (round-1 corrections R1-02/R1-05) · Track: Platform α · Executor: agent · Depends on: I · Parallel with: M/N/P data-layer prep (their tenancy runtime comes from F; only route-level work needs J's middleware final)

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

(executing agent fills this in.)
