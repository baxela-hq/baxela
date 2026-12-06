# Phase AF — Console commands, scheduler & seeders roundup

Written against MASTER v0.2 (round-1 correction R1-15: incremental model, not "parallel with everything") · Track: Infra η · Executor: agent · **Runs incrementally: commands port inside each module phase's loop (B's catalog is the per-phase checklist); AF itself is the closure pass that runs after AI+AH** · Parallel with: AG; closure sequencing per MASTER §6

## Goal

Close the CLI gap: every artisan command that modules registered has a nest-commander equivalent, every schedule entry has a @nestjs/schedule registration, and the seeder story (reference vs demo, SEED_ORDER) is complete and runnable end-to-end on a fresh `baxela_nest`. The closure pass diffs B's catalog against everything the module phases registered and ports the remainder — it cannot run "parallel with all modules" (v0.1 contradiction, fixed).

Laravel source: `Modules/*/app/Console/**`, root `routes/console.php` / Kernel schedule, `core.tenancy.command_modes` config, `Modules/*/database/seeders/**`.

## Steps

1. Diff B's command catalog against nest-commander commands registered during module phases → the gap list (this phase's work queue). Port each: name, args, options, output format, exit codes.
2. **Run modes:** port `core.tenancy.command_modes` declarations — every command declares tenant/central/inactive mode; replicate the undeclared-command failure as a startup check (registry validation) so the architecture-test guarantee carries over.
3. **Scheduler:** port every schedule entry (frequency, overlap prevention (`withoutOverlapping` equivalent — BullMQ repeatable or distributed lock), run-in-queue entries).
4. **Seeders finalize:** run the full canonical order on a fresh `baxela_nest` (mirroring the AGENTS.md reseed sequence): Core → Auth → Tenant → Media → Catalog → Content → Tax → Setting → Shipping → Payment → User → Inventory → Discount → Menu → Cart → Order → Contact → Notification → Support (+ StorefrontHostsSeeder equivalent); verify `Auth-before-Tenant` membership grant behavior; demo seeds behind a flag; document the one-command dev reset (`db:seed --fresh` equivalent of `migrate:fresh` + seed).
5. Queue worker check: all BullMQ processors registered and alive in `api-worker`; document queue map.
6. Parity: CLI parity is checked by scripted runs (harness gains a `--cli` mode: run command both sides where side-effectful output is comparable; pure-stdout commands get snapshot compares with date normalizers).
7. Commit; this phase does NOT freeze any module (it's cross-cutting).

## Verification

- Fresh-DB bootstrap: `pnpm --filter api migration:run && pnpm --filter api db:seed` yields a fully seeded, parity-checkable Nest DB.
- Command catalog checklist 100%; scheduler registrations match the catalog; run-mode validation fails loudly on an undeclared scratch command (deleted after proving).

## Acceptance criteria

- [ ] Zero missing commands/schedule entries vs B's catalog; one-command dev reset works.

## Ported log

(executing agent fills this in.)
