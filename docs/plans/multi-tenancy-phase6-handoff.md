# Multi-Tenancy Phase 6 — Handoff to the implementing agent

> **SUPERSEDED (2026-12-03).** Phase 6 is complete: all batches below landed and were
> verified (storefront lint/build/tsc clean; SQLite 1711 passed / 16 skipped; PostgreSQL
> parallel-per-worker 1730 passed; `composer analyse` exit 0). The finished-phase record —
> batches, seven deviations (incl. the media-resolution follow-up), two-host compose evidence — lives in
> `docs/plans/multi-tenancy.md` (Implementation Record, Phase 6). This document remains only
> as the historical brief — do NOT execute the "What you build, in order" section below; it
> is done. Phase 7 (admin panel) is next.

You are implementing **Phase 6 (Storefront)** of `docs/plans/multi-tenancy.md` (§8 Phase 6)
on branch `feat/multi-tenancy`. Phases 1–5 are done, verified and pushed (HEAD at this
brief: `308bd1f6`). The backend is fully tenant-aware — Phase 6 teaches the Next.js
storefront to speak the host contract.

Before writing code, read: this document; the plan's **§7 (Host contract — one
definition, no ambiguity)**, §8 Phase 6, and §10 rows **14, 15, 51**. The storefront
lives in `apps/storefront` (Next.js + next-intl; `proxy.ts` stays next-intl-only).

## Ground rules

- The plan text is authoritative; deviations MUST be logged in the Implementation Record
  (end of `docs/plans/multi-tenancy.md`), Phase 6 section.
- Conventional commits, scope `storefront`. Commit after every verified batch and push to
  `origin/feat/multi-tenancy`. The local `commit-msg` hook enforces the convention.
- The backend needs NO changes for this phase — everything you need is already live:
  - `X-Tenant-Host` is honored on **public/user routes only** (§3.1); admin routes ignore
    it; `X-Forwarded-Host` is never trusted.
  - `tenant_domains` maps hosts → stores; **seed two local hosts** for the e2e proof:
    `a.localhost` and `b.localhost` (verified rows in `tenant_domains`, one primary per
    store) plus the existing `localhost` → default. Seed via the Tenant module's models
    in a dedicated seeder or the develop seeder flow — and log the choice.
  - The storefront talks cross-origin to the API: the browser sends `location.host`, SSR
    fetches send `headers().host` (§7).
- Frontend verification: `pnpm --dir apps/storefront lint` and `build` must pass; the e2e
  proof runs through Docker Compose (the storefront container + nginx + backend), two
  local hosts resolved via `/etc/hosts` or curl `--resolve`.

## What you build, in order

### Batch 1 — Host forwarding in the API client layer (§7)

- `apps/storefront/lib/api/client.ts`: every request carries **`X-Tenant-Host:
  location.host`** (browser) — one chokepoint, beside the existing `X-Cart-Token`
  header.
- `apps/storefront/lib/api/server.ts`: SSR fetches forward **`headers().host`** as
  `X-Tenant-Host` (the visitor's storefront host, not the API's).
- Do NOT touch `proxy.ts` (stays next-intl-only, §7).
- **Never** forward `X-Tenant-Id` from the storefront (admin-only header, §7); never
  forward `X-Forwarded-Host`.
- Verify: against the running compose stack, `curl` the public products endpoint with
  `X-Tenant-Host: a.localhost` vs `b.localhost` and observe store-scoped results (the
  backend already honors it — row 55's contracts are Phase 5-tested).

### Batch 2 — Per-host rendering (§8 Phase 6)

- `lib/site-url.ts`: derive the per-request origin from `headers().host` (SSR) /
  `location.host` (client) — never a hardcoded env base. `metadataBase`, sitemap
  (`lib/sitemap.ts`), robots, canonical URLs and Open Graph URLs derive from it.
- Settings/theme/menu per tenant: the storefront already fetches settings, theme and
  menus from the API — they are store-scoped server-side (Phases 2–4), so they become
  per-host automatically once Batch 1 lands. Verify rather than implement; fix any
  hardcoded fallback that defeats it (e.g. a cached module-level settings fetch keyed
  without the host — key per host or drop the cache).
- Media and image URLs rendered with the resolved store host (§6.4/rev 4.2): image URLs
  from the API are relative keys (Phase 4) — render them against the resolved origin.

### Batch 3 — Payment return URLs from tenant domains (§8 Phase 6)

- Payment return URLs (`return_url` in payment initiation) derive from the tenant's
  verified domain (the tenant snapshot / `tenant_domains`), not from env. The Order/Payment
  backend builds these — check `Modules/Payment`'s return-URL assembly (env + hard-coded
  `/en/` was the Phase 4 record's noted state) and wire it to the tenant snapshot's
  primary verified domain. If the backend change turns out necessary, implement it as a
  separate `feat(backend/payment): ...` commit and log the deviation.
- Return URLs keep the locale segment from the request locale (§6.10's locale note).

### Batch 4 — The acceptance proofs

1. **Two hosts e2e**: seed `a.localhost` (store A) + `b.localhost` (store B); through
   compose, both hosts render their own store end-to-end (products, theme, settings,
   menus). Curl-level + at least one browser-level screenshot or HTML assert per host.
2. **Row 15**: a guest cart token minted on A used against B gains no access.
3. **Row 14 / host-spoofing tests**: forged `X-Tenant-Id`, `X-Forwarded-Host`, and
   `Host`-override combinations on a **user** route cannot switch the tenant identity —
   the backend ignores them (§3.1/§7), but write the tests that prove the storefront
   cannot be tricked into sending a spoofed identity (the client always sends
   `location.host`/`headers().host`).
4. **Row 51**: the same product slug in two stores resolves on each store's host to its
   own product.
5. **Customer account across stores**: one global user signs in; carts/orders are
   per-store (the backend already scopes them — prove the storefront surfaces it).

Where to put the tests: storefront-side assertions in `apps/storefront` (vitest where the
app has tests; otherwise curl/HTML asserts documented in the record), plus backend
feature tests where a gap is real (e.g. return-URL derivation gets a backend feature
test if you touch backend code in Batch 3).

## Verification gates

- `pnpm --dir apps/storefront lint && pnpm --dir apps/storefront build`
- Backend (only if touched): `docker compose exec -T app nice -n 10 composer analyse`
  + the affected module suites; the full SQLite plane before the phase's final commit.
  **Never run the PostgreSQL plane under `pest --parallel` on one shared database** — use
  `php scripts/test-pg.php 4` (per-worker databases, landed in Phase 5).
- Full SQLite + pgsql planes once at phase end if you touched backend code; otherwise the
  storefront build/lint + the compose e2e proof close the phase.

## Final steps

- Update the Implementation Record (end of `docs/plans/multi-tenancy.md`): a Phase 6
  section with what landed per batch, every deviation + reason, the e2e proof evidence
  (hosts, curl outputs or screenshots), and lint/build output.
- Mark the handoff brief `multi-tenancy-phase6-handoff.md` SUPERSEDED at sign-off (the
  Phase 4 brief's pattern).
- Commit per batch (`feat(storefront): ...`), push after each verified batch and at the
  end.

## Known context (do not re-litigate)

- Host contract precedence and header semantics are §7 — the backend is final; storefront
  work is conforming to it.
- Media keys are relative (Phase 4); the trash disk is private and never URL-addressable.
- Guest cart tokens ride `X-Cart-Token` (existing client code).
- The API's `Host` on tenant-domain deployments is already consulted by identification
  (§3.1 priority 3) — the storefront doesn't need to send anything extra for that.
- `apps/admin` is Phase 7 — do not touch it.
