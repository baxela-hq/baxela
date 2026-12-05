# Phase J — Tenant module

Written against MASTER v0.1 · Track: Platform α · Executor: agent · Depends on: I · Parallel with: M/N/P data-layer prep (their tenancy runtime comes from F; only route-level work needs J's middleware final)

## Goal

Port the Tenant module (3,591 prod LOC, 20 controllers, 18 actions, 5 models, 6 migrations, 5 requests, 20 routes): tenant/domain/membership/language/currency management, host-based tenant resolution finalization, CentralOperations concrete registry, store provisioning. This makes tenancy real end-to-end — every later module depends on its middleware behaving identically.

Laravel source: `apps/backend/Modules/Tenant/**`, `docs/plans/multi-tenancy.md` (§4.4 classification, §6.7.2 command modes, §7 host contract), `Modules/Core/app/Contracts/Gateways` tenant-related interfaces from B's catalog.

## Steps

1. Loop 0–13 with this port mapping:
   - Tables (installation-level, no tenant scope): `tenant_tenants`, `tenant_domains`, `tenant_memberships`, `tenant_languages`, `tenant_currencies` → entities + migrations (DDL parity; composite tenant FK rules do NOT apply here — verify against §4.4).
   - Host-contract middleware from F's scaffolding: finalize `X-Tenant-Host` (storefront/user routes) and `X-Tenant-Id` (admin routes, membership-enforced) resolution against real membership tables; unknown-host/unknown-id/membership-missing error parity (same codes/status).
   - `TenantGateway` (or equivalent Core contract impl): active languages/currencies for current tenant — the read every i18n module uses.
   - CentralOperations: port every registered operation (registry from Core/F) with handlers, authorized callers, mandatory reasons.
   - Store provisioning flow (create tenant + owner membership + defaults): transactional action; `SeedsDefaultTenant` equivalent for seeders.
   - All 20 admin/super-admin routes (list/create/update domains, memberships, languages, currencies) + any public host-verification route — identical paths/names/permissions.
2. Loop 14 — parity matrix: per-route happy/error families PLUS tenancy-specific: wrong membership on `X-Tenant-Id` (403 parity), unknown host (404/400 parity), language/currency CRUD validation, CentralOperations authorization (non-authorized caller rejection), host+id conflicts. Auth specs now unskippable — this phase itself needs auth… ⚠ see gate below.
3. Loop 15–16 (contracts regen + freeze).

**Gate note:** Tenant's admin routes require sanctum auth. Port order inside this phase: data layer + gateway + middleware first; controller parity specs marked `requiresPhase: K` where they need a logged-in super-admin. Two options (owner picks at handoff): (a) land J data-layer + middleware now, defer J's authenticated spec matrix to immediately after K (a small "J.5" follow-up listed in the ported log); or (b) run J after K despite the soft dependency (J's middleware is needed by K's specs…). Recommended: (a) — J lands everything, K unskips J's specs as its first act.

## Verification

- Parity matrix green for unauthenticated families; authenticated families recorded (goldens) and unskipped+green right after K.
- `parity:schema` allow-list shrinks by the 5 tenant tables; Bruno `--module=tenant` smoke on available routes.
- Middleware behavioral table (host→tenant, id+membership, MODE_INACTIVE, central ops) reviewed against `multi-tenancy.md` §7 by the owner.

## Acceptance criteria

- [ ] All steps above; freeze recorded; the J.5 follow-up (if chosen) listed explicitly.

## Ported log

(executing agent fills this in.)
