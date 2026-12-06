# Phase AD — Transfer module (import/export orchestration)

Written against MASTER v0.2 (round-1 correction R1-08: participant inventory + correct doc path) · Track: Services ζ · Executor: agent · Depends on: all participant modules (per B's transfer catalog — Contact, Content, Core, Discount, Inventory, Menu, Order, Payment, Setting, Shipping, Support, Tax, User) · Parallel with: AE/AG

## Goal

Port Transfer (518 prod LOC orchestration): import/export run lifecycle, streaming, transfer locks, and the participant registry — **the participants themselves port inside their own module phases** (each phase's loop step for Transfer per B's catalog); AD owns orchestration + registry + locking + the Core transfer endpoints (MASTER §4.1).

Laravel source: `apps/backend/Modules/Transfer/**`, **`apps/backend/docs/transfer.md`** (authoritative — note the path: inside `apps/backend/docs/`, NOT repo root), `docs/plans/multi-tenancy.md` §6.10, B's transfer participant catalog (R1-08).

## Steps

1. Loop 0–4: transfer-run tables (check §4.4), `core_transfer_locks` entity (Core table — reconcile with F), DDL parity.
2. **Participant registry:** port the registry mechanism (module → participant map); reconcile against B's catalog: **every registered participant has its Nest counterpart** (implemented in the owning module phase — checklist in ported log; participants are Contact, Content, Core, Discount, Inventory, Menu, Order, Payment, Setting, Shipping, Support, Tax, User; **intentionally excluded: Auth, Audit, Cart, Notification, binary Media files — exclusions are part of the contract, not omissions**). Port Core's own participant + Core data export/import endpoints here.
3. Orchestration: run lifecycle (start/progress/fail/complete), streaming format (CSV/JSON per docs) byte-compatible with existing exports, locking semantics (concurrent-run prevention, §6.10), partial-failure handling; import previews/history endpoints if present.
4. Routes (3) + commands (coordinate with AF) via loop 5–13.
5. Loop 14 matrix: export round-trip (seeded fixtures → export from Laravel and from Nest → artifact comparison per G's binary/structural representation), import into empty tenant, lock contention, participant failure rollback.
6. Loop 15–16.

## Verification

- Parity matrix green incl. artifact round-trip compare; participant checklist complete.

## Acceptance criteria

- [ ] Orchestration + registry + locks ported; matrix green; freeze logged.

## Ported log

(executing agent fills this in.)
