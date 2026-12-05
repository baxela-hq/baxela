# Phase AD — Transfer module (import/export orchestration)

Written against MASTER v0.1 · Track: Services ζ · Executor: agent · Depends on: all participant modules (Q, L, M, AB, + whoever B's transfer registry lists) · Parallel with: AE/AF/AG

## Goal

Port Transfer (518 prod LOC orchestration + the participant registry): import/export runs, streaming, transfer locks, participant registry — the standard every module implemented a `*Transfer` class against (`docs/transfer.md` is authoritative).

Laravel source: `apps/backend/Modules/Transfer/**`, `docs/transfer.md`, participant classes registered in each module's config (`'transfer' => ['class' => …]`).

## Steps

1. Loop 0–4: transfer-run tables (check §4.4), `core_transfer_locks` entity (Core table, may already exist from F — reconcile), DDL parity.
2. **Participant registry:** port the registry mechanism (module → participant class map); verify every participant registered in Laravel module configs has its Nest counterpart (Q's CatalogTransfer, AB's SupportTransfer, etc. — checklist in ported log).
3. Orchestration: run lifecycle (start/progress/fail/complete), streaming format (CSV/JSON per docs) byte-compatible with existing exports, locking semantics (concurrent-run prevention), partial-failure handling.
4. Routes (3) + commands (runs may be command-triggered — coordinate with AF's command roundup) via loop 5–13.
5. Loop 14 matrix: export round-trip (seeded fixtures → export from Laravel and from Nest → byte-compare artifacts with size-tolerance normalizers), import into empty tenant, lock contention, participant failure rollback.
6. Loop 15–16.

## Verification

- Parity matrix green incl. artifact round-trip compare; participant checklist complete.

## Acceptance criteria

- [ ] Orchestration + registry + locks ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
