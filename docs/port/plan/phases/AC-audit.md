# Phase AC — Audit module

Written against MASTER v0.1 · Track: Services ζ · Executor: agent · Depends on: K, AA · Parallel with: AD-prep

## Goal

Port Audit (715 prod LOC, 2 controllers, 3 actions, 1 model, 1 migration, 2 routes): activity log + listeners + admin query filters. Small, but it closes the Auth↔Audit import cycle with the contract-event mechanism.

Laravel source: `apps/backend/Modules/Audit/**` (Listeners + Filters), B's events catalog for the audited event list.

## Steps

1. Loop 0–4: audit table (installation-level or tenant-scoped per §4.4 — check), entity, DDL parity.
2. **Listener farm:** port every audit listener (which events write which audit rows — actor, context, payload redaction rules exactly as implemented).
3. Query routes (2) with the Filters (QueryService param parity — Audit has custom filters in `app/Filters/`).
4. Auth↔Audit closure: verify no direct imports either way (contract events only), same eslint-style rule as Y's Core→Order check.
5. Loop 14 matrix: audited actions produce identical audit rows (actor/meta/shape), filter/query parity, no-audit-on-unaudited confirmation.
6. Loop 15–16.

## Verification

- Parity matrix green; listener coverage checklist complete; cycle-closure rule green.

## Acceptance criteria

- [ ] Module ported, frozen, matrix green.

## Ported log

(executing agent fills this in.)
