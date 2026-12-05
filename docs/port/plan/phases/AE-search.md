# Phase AE — Search / Meilisearch integration

Written against MASTER v0.1 · Track: Infra η · Executor: agent · Depends on: R (searchable content) · Parallel with: AF/AG

## Goal

Port the search integration. **Audit-first phase:** on 2026-12-05 no `config/scout.php` existed while a `search` (Meilisearch) compose service runs — the plan does not assume; this phase starts by establishing what Laravel actually does, then ports exactly that (including "nothing user-facing yet" as a valid outcome documented + minimal service port).

## Steps

1. **Audit:** grep for scout/meilisearch usage across `apps/backend` (composer.json deps, `.env` keys, `searchable()`-style classes, HTTP calls to the search service, console commands); interview the compose `search` service config. Write `docs/port/inventory/<date>-search-audit.md` with findings and one of three outcomes: (a) full integration exists → port it; (b) dormant/partial → port what exists, stub the rest behind the same interface; (c) nothing → define the Nest search service interface + no-op impl for future use and close the phase.
2. If (a)/(b): official `meilisearch` JS client; index definitions (names, primary keys, searchable/filterable attributes) extracted from the Laravel side; indexing hooks on the same model-event points (R's stubs from its step 3 get real); index management commands (rebuild etc. — coordinate with AF); search endpoints ported with identical query/result shapes (routes + transformers via the standard loop).
3. Parity matrix: indexing observable (product create/update/delete → index doc changes), search query result shapes + relevance ordering (Meilisearch is the same engine on both sides — outputs must match), error families.
4. Loop 15–16 equivalents (contracts regen if endpoints added).

## Verification

- Audit doc committed; matrix green for whatever surface exists; docker `search` service exercised from Nest.

## Acceptance criteria

- [ ] Reality documented; integration (or explicit no-op decision) ported; matrix green.

## Ported log

(executing agent fills this in.)
