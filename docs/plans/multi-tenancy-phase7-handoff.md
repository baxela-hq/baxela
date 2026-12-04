# Multi-Tenancy Phase 7 — Handoff to the implementing agent

> **SUPERSEDED (2026-12-03).** Phase 7 is complete: all batches below landed and were
> verified (admin `build`/`lint` clean; `composer analyse` exit 0; SQLite 1720 passed / 16
> skipped; PostgreSQL parallel-per-worker 1736 passed / 0 failed). The finished-phase record —
> batches, seven deviations, and the browser acceptance evidence — lives in
> `docs/plans/multi-tenancy.md` (Implementation Record, Phase 7). This document remains only
> as the historical brief — do NOT execute the "Your work, in order" section below; it is
> done. Phase 8 (infra, Bruno, docs, security gate) is next.

You are implementing **Phase 7 (Admin panel)** of `docs/plans/multi-tenancy.md` (§8
Phase 7) on branch `feat/multi-tenancy`. Phases 1–6 are done, verified and pushed (HEAD
at this brief: `ff19bd02`). The backend is fully tenant-aware — Phase 7 builds the admin
UI on top of it, plus one needed backend addition (domain verification endpoints).

Before writing code, read: this document; the plan's §8 Phase 7, §6.5 Category 2/3,
§9.7 (domain lifecycle + DNS rebinding), and §10 rows **16, 34, 62, 71, 72, 74, 90**;
the Implementation Record at the end of `docs/plans/multi-tenancy.md` (Phases 1–6);
`apps/admin/AGENTS.md` (build IS the typecheck; i18n keys in **every** locale, en + fa;
RTL-safe logical utilities; the canonical CRUD anatomy is `src/features/catalog/categories`).

## Ground rules

- The plan text is authoritative; deviations MUST be logged in the Implementation Record
  (end of `docs/plans/multi-tenancy.md`), Phase 7 section.
- Conventional commits, scope `admin` or `backend/{module}`. Commit after every verified
  batch, push to `origin/feat/multi-tenancy` after each verified batch.
- Frontend gates per batch: `pnpm --dir apps/admin build` (the typecheck) and
  `pnpm --dir apps/admin lint` clean. i18n: new keys live in
  `apps/admin/public/locales/{en,fa}/tenant/…` — **en and fa both complete**, no new
  `messages.*` keys, RTL-safe logical utilities.
- Backend gates when touched: `composer analyse` exit 0, Pint on touched files, affected
  module suites; the full SQLite + `php scripts/test-pg.php 4` (parallel pgsql) planes
  once at phase end. **Never run the pgsql plane under pest `--parallel` on one shared
  database.** Work through Docker Compose; prefix heavy commands with `nice -n 10`.
- Architecture facts you must not re-litigate: the §7 host contract
  (`X-Tenant-Id` is admin-audience only, membership-enforced server-side); spatie team =
  tenant; `PlatformRoleAssignment` for platform roles; per-tenant payment credentials;
  extensions are platform-wide (P3 — super-admin only); onboarding is the tenant-neutral
  `onboarding` audience (never inside a tenant context).
- Do not touch `apps/storefront` (done in Phase 6) or `apps/backend` beyond the domain-
  verification endpoints this phase legitimately needs (Batch 3).

## Already in place (do not redo)

- Sign-in response carries `memberships` + `active_tenant` (Phase 3) — the admin's
  `SignInResponse` type currently DROPS them; extending that type is your Batch 1.
- Backend endpoints, all live: `/tenant/admin/tenants` CRUD + suspend/activate,
  `/tenants/{id}/domains` attach/list/release,
  `/tenant/admin/memberships` (list/invite/activate/suspend/remove/
  transfer-ownership/roles sync — Phase 3 Category 2, permission-guarded),
  `POST /api/v1/onboarding/tenants` (onboarding audience, quota-serialized),
  `/payment/admin/credentials` (per-tenant, Phase 4).
- The store switcher must list the member's OWN stores only (A5) — the sign-in
  `memberships` payload is that list.
- The suite default test tenant is 1; PostgreSQL sequences survive rollbacks — never
  hard-code row ids in backend tests.

## Your work, in order

### Batch 1 — Tenant identity in the admin (rows 16, 34)

- `apps/admin/src/stores/tenant-store.ts` (new): holds `memberships`,
  `activeTenantId`, and the active tenant snapshot; persisted across reloads the way
  `auth-store.ts` persists its snapshot; **cleared on sign-out**.
- `src/shared/lib/api-client.ts`: an interceptor/request wrapper adding
  **`X-Tenant-Id: <activeTenantId>`** to every admin API call when a tenant is active,
  and omitting it when not (onboarding + platform routes must never carry it).
- Extend the sign-in response type + auth flow to keep `memberships`/`active_tenant`
  (Phase 3 already returns them) and initialize the tenant store after sign-in: one
  membership → auto-select; several → the switcher decides; none → the admin lands on
  the onboarding/creation path.
- Real `team-switcher.tsx` (replacing the template placeholder in
  `src/components/layout/`): lists ONLY the member's own stores (A5); switching = set
  the store's active tenant + **`queryClient.clear()`** + router refresh (row 16);
  rapid back-and-forth must never mix responses (row 34 — in-flight requests cancel or
  are refetched after the clear).
- i18n: `locales/{en,fa}/tenant/…` namespace starts here.

### Batch 2 — Tenant management UI (rows 71, 72)

- `src/features/tenants/` following the canonical CRUD anatomy
  (`src/features/catalog/categories`): list/create/show/update/suspend/activate/delete
  for the platform super-admin (these routes are super-admin-only server-side; no store
  role can reach them).
- Members UI per store: list, invite (email), activate, suspend, remove,
  transfer-ownership, role assignment (the Phase 3 Category-2 endpoints — all run in the
  active tenant's context server-side; row 72's cross-store rejection is backend-proven,
  the UI just must not offer it).
- Onboarding UI (row 71): a signed-in user WITHOUT an active tenant creates a store via
  `POST /api/v1/onboarding/tenants` (no `X-Tenant-Id` on this call — onboarding
  audience); on success the new store becomes the active tenant. Quota-exceeded errors
  surface the server's message.
- Tests: row 71/72 flows through the UI where the tooling allows; the backend halves are
  already proven (`MembershipManagementTest`, `OnboardingTest`).

### Batch 3 — Domain verification (rows 74, 90) — includes the missing backend

**The backend has NO verification endpoints today** — the schema columns exist from
Phase 1 (`verification_token_hash`, method, expiry, release, cooling-off) but the
lifecycle is not reachable. Build, in `Modules/Tenant`:

- `POST /tenant/admin/tenants/{id}/domains/{domainId}/challenge` (issue — generates the
  token hash + expiry), `POST .../verify` (validates), and reuse the existing release
  route; super-admin-only like the rest of `tenants.*`.
- The verify check follows §9.7: HTTPS-first fetch of the challenge, the connection
  **pinned to the pre-resolved validated IP** (host header preserved), IPv4-mapped IPv6
  and aliases rejected, prohibited peers (private ranges) never reached (row 90); an
  expired token is rejected and the domain STAYS pending (row 74). Reuse the SSRF-pin
  pattern from `Modules/Webhooks/app/Support/UrlGuard.php`.
- Feature tests for rows 74 + 90 (the rebinding proof needs a controllable resolver —
  follow the two-connection/isolation test patterns in `Modules/Media/tests/Feature/
  MediaGenerationConcurrencyTest.php` only if actually needed; a pinned-IP unit test
  against a stubbed resolver is acceptable and faster).
- Frontend: the domain-verification UI inside `features/tenants/` — attach domain →
  challenge → verify → release, states for pending/verified/cooling-off/expired, all
  strings in en + fa.

### Batch 4 — Payment config UI + extension toggles move (row 62)

- Payment gateway config UI (per tenant): read/write `/payment/admin/credentials` for
  the ACTIVE tenant only (per-tenant rows, Phase 4); webhook secret + enabled toggle per
  driver; masked secret display; the UI keys everything by the active tenant so
  switching stores re-reads (row 16 semantics apply here too).
- Extension toggles move OUT of the store admin to the platform super-admin (P3): today
  `features/setting/settings` hits installation-level `core.admin.extensions.*` routes.
  Backend-first: add `'api.core.admin.extensions.'` to `core.tenancy.super_admin_only_routes`
  (Core config) so the routes carry no permission rows (row 62: store admin → 403;
  super-admin → succeeds), re-run `auth:sync-permissions`, and re-home the UI behind the
  super-admin identity. **Run the full Contact/Auth + tenant registry suites after this**
  — the permission-row removal is visible to the architecture tests.
- i18n + fa completion for everything above.

### Batch 5 — Storefront deep-links + acceptance polish

- "View storefront" deep-links from the active tenant's primary verified domain (the
  tenant snapshot), per §8 Phase 7.
- Row 16/34 polish pass: assert the refetch (not stale render) including rapid
  back-and-forth switching; concurrent in-flight requests cancel/refetch.
- Acceptance sweep of rows 16, 34, 62, 71, 72, 74, 90.

## Acceptance (§8 Phase 7)

Row 16 (switch = cache clear + refetch, no stale cross-tenant render, rapid
back-and-forth), row 34 (responses never mixed), row 62 (store admin 403 on extension
routes; super-admin succeeds), rows 71–72 (onboarding round-trip; member management
permission-guarded), row 74 (expired token rejected, domain stays pending), row 90 (DNS
rebinding protections) — plus locales en + fa complete for every new key.

## Final steps

- Update the Implementation Record (end of `docs/plans/multi-tenancy.md`): Phase 7
  section with per-batch notes, every deviation + reason, and the verification output
  (build/lint + backend analyse + planes).
- Mark this brief SUPERSEDED at sign-off (the Phase 4/6 pattern).
- Phase 8 (infra, Bruno, docs, the final adversarial security gate) is next — NOT part
  of this phase.
