# Phase AE — Search / Meilisearch integration

Written against MASTER v0.2 (round-1 correction R1-13: fail-closed tenant filtering) · Track: Infra η · Executor: agent · Depends on: R (searchable content) · Parallel with: AF/AG

## Goal

Port the search integration. **Audit-first phase:** on 2026-12-05 no `config/scout.php` existed while a `search` (Meilisearch) compose service runs — the plan does not assume; this phase starts by establishing what Laravel actually does, then ports exactly that. Regardless of audit outcome, the **multi-tenancy §6.8 invariant applies: one shared Meilisearch index with a mandatory, centrally-enforced `tenant_id` filter that request parameters cannot override.**

## Steps

1. **Audit:** grep for scout/meilisearch usage across `apps/backend` (composer.json deps, `.env` keys, `searchable()`-style classes, HTTP calls to the search service, console commands); read `docs/plans/multi-tenancy.md` §6.8; interview the compose `search` service config. Write `docs/port/inventory/<date>-search-audit.md` with findings and one of three outcomes: (a) full integration exists → port it; (b) dormant/partial → port what exists, stub the rest behind the same interface; (c) nothing → define the Nest search service interface + no-op impl for future use and close the phase.
2. If (a)/(b): official `meilisearch` JS client; index definitions (names, primary keys, searchable/filterable attributes) extracted from the Laravel side; indexing hooks on the same model-event points (R's stubs get real); index management commands (coordinate with AF); search endpoints with identical query/result shapes. **Tenant safety (R1-13) is part of the Core search client abstraction, not each module's job:** every indexed document carries `tenant_id`; the client injects the filter from TenantContext centrally; a missing/unset tenant on a tenant-scoped query **fails closed**; the filter is not overridable by request params.
3. Parity matrix: indexing observable (product create/update/delete → index doc changes incl. **tenant-correct placement**), search result shapes + relevance ordering (same engine both sides — outputs must match), error families, **cross-tenant probe: tenant A's query never returns tenant B documents; deletion/update on tenant-state change behaves per §6.8**.
4. Loop 15–16 equivalents (contracts regen if endpoints added).

## Verification

- Audit doc committed; matrix green for whatever surface exists; docker `search` exercised from Nest; cross-tenant probe spec green.

## Acceptance criteria

- [ ] Reality documented; integration (or explicit no-op decision) ported; fail-closed tenant filtering proven; matrix green.

## Ported log

(executing agent fills this in.)
