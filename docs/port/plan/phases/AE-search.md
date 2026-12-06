# Phase AE — Search / Meilisearch integration

Written against MASTER v0.3 · Track: Infra η · Executor: agent · Depends on: R (searchable content) · Parallel with: AF/AG

## Goal

Port the search integration. **Audit-first phase:** on 2026-12-05 no `config/scout.php` existed while a `search` (Meilisearch) compose service runs — the plan does not assume; this phase starts by establishing what Laravel actually does, then ports exactly that. Regardless of audit outcome, the **multi-tenancy §6.8 invariant applies: one shared Meilisearch index with a mandatory, centrally-enforced `tenant_id` filter that request parameters cannot override.**

## Steps

1. **Audit:** grep for scout/meilisearch usage across `apps/backend` (composer.json deps, `.env` keys, `searchable()`-style classes, HTTP calls to the search service, console commands); read `docs/plans/multi-tenancy.md` §6.8; interview the compose `search` service config. Write `docs/port/inventory/<date>-search-audit.md` with findings and one of three outcomes: (a) full integration exists → port it; (b) dormant/partial → port what exists, stub the rest behind the same interface; (c) nothing → keep a no-op adapter behind the Core client (below) and close the phase.
2. **Core search client — MANDATORY regardless of audit outcome (R2-08):** the central tenant-enforcing client abstraction is built in every branch: it injects the `tenant_id` filter from TenantContext, rejects (fail-closed) any tenant-scoped query without tenant context, and refuses caller-supplied tenant-filter overrides. In outcome (a)/(b) it wraps the official `meilisearch` JS client; in outcome (c) the no-op adapter still enforces the same policy.
3. If (a)/(b): index definitions (names, primary keys, searchable/filterable attributes) extracted from the Laravel side; indexing hooks on the same model-event points (R's stubs get real); index management commands (coordinate with AF); search endpoints with identical query/result shapes — all through the Core client.
4. Parity matrix: indexing observable (product create/update/delete → index doc changes incl. **tenant-correct placement**), search result shapes + relevance ordering (same engine both sides — outputs must match), error families, **cross-tenant probe where a query path exists (outcome a/b): tenant A's query never returns tenant B documents**; in outcome (c), the client-policy specs (fail-closed, no-override) still run against the no-op adapter.
5. Loop 15–16 equivalents (contracts regen if endpoints added).

## Verification

- Audit doc committed; matrix green for whatever surface exists; docker `search` exercised from Nest where applicable; cross-tenant probe green where a query path exists; client-policy specs green in every outcome.

## Acceptance criteria

- [ ] Reality documented; Core tenant-enforcing client built + policy-proven in ALL outcomes; integration (or no-op adapter) ported; matrix green.

## Ported log

(executing agent fills this in.)
