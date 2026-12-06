# Phase L — User + Setting modules

Written against MASTER v0.3 · Track: Platform α · Executor: agent · Depends on: K (can start on data layer during K's tail) · Parallel with: M/N/P

## Goal

Port two small modules together: **User** (1,955 LOC, 14 ctl, 12 actions, 4 models, 3 migrations — profiles, addresses, wishlist) and **Setting** (2,440 LOC, 7 ctl, 3 actions, 2 models, 1 migration — settings KV with tenant + platform tiers).

## Steps — User

1. Loop 0–13 — **tenancy classification corrected (R1-07):** customer profiles and addresses are **GLOBAL (installation-level), scoped to their owning user — NOT tenant-scoped** (`multi-tenancy.md` §2.1/§4.4; customers shop across stores; store staff cannot access the global address book). Verified in code: no `TenantScopedTrait` on Profile/Address models. `WishlistItem` IS tenant-scoped (it does use the trait). Port: profile/address CRUD with **user-level ownership enforcement** (user A touching user B's data → error parity), default-address semantics, public/user/admin audience split per route inventory, wishlist routes on the tenant-scope runtime. Note for Y: **order address snapshots (`order_addresses`) are store-owned and tenant-scoped — they belong to Order, not here.**
2. Loop 14: matrix per route family (ownership denials; cross-tenant wishlist isolation; admin-vs-customer visibility rules exactly as Laravel enforces).
3. Loop 15–16.

## Steps — Setting

4. Loop 0–13: `setting_settings` with **platform-tier rows (`tenant_id` NULL)** — model the NULL-tenant rows explicitly (query paths: tenant scope vs platform fallback — extract the exact resolution order from Laravel's Setting service/gateway); admin settings CRUD (permissioned), public storefront settings read (the storefront config endpoint), user-scoped settings if present.
5. Settings Gateway/contract impl for other modules (Core contract from B's catalog).
6. **Transfer (R2-04):** port User's and Setting's standard participants in THIS phase (Setting before User per the standard's dependency order: Core → Setting → … → User) — loop step 11b.
7. Loop 14: matrix incl. platform-vs-tenant resolution cases and permission denials.
8. Loop 15–16.

## Verification

- Both modules' parity matrices green; schema allow-list shrinks; Bruno smoke both.
- Setting resolution-order table documented in ported log with Laravel citations.

## Acceptance criteria

- [ ] Both modules ported, frozen, matrices green.

## Ported log

(executing agent fills this in.)
