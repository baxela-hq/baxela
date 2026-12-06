# Phase AH — Extension system

Written against MASTER v0.2 (round-1 correction R1-15: runs AFTER AI — Builder is the last *module*, Extensions is the last *backend feature*) · Track: Final · Executor: agent · Depends on: AI + all backend modules ported (locked decision #7) · Parallel with: AJ/AK batches

## Goal

Port the extension system onto TS/npm per the locked re-bet: extensions are npm packages; `baxela:install`-equivalent lifecycle command wraps `pnpm add --ignore-scripts`; host-driven install hook; restart-to-activate; type+compat gates; rollback discipline. The marketplace npm-registry facade is explicitly OUT (post-launch).

Laravel source: `Modules/Core/app/Extensions/**`, `core_extensions` table + F's entity, lifecycle commands (`baxela:install/enable/disable/remove`), `docs/plans/extension-e0-e2.md` (authoritative for intended semantics), `marketplace-phase{3,4,5}.md` (context: what the host must support).

## Steps

1. Read extension-e0-e2.md fully; write `docs/port/inventory/<date>-extension-semantics.md` mapping each Laravel lifecycle behavior → Nest mechanism (npm package, pnpm add with `--ignore-scripts`, lockfile update, activate-on-restart via a discovery/manifest step at boot).
2. **Host integration contract:** how an extension package declares itself (package.json convention + manifest: id, version, compat range, entry points — module class registration, event listeners, admin UI contributions if any); boot-time discovery+registration; disabled-state (installed-but-inactive) semantics.
3. **Lifecycle commands** (nest-commander): install/uninstall/enable/disable/remove with the exact state transitions + failure rollback from the plan doc; `--ignore-scripts` wrapping and why (document the security rationale — untrusted packages must not execute at install time).
4. **Compat gates:** type gates (TS types versioned via `@baxela/contracts`-style host API surface), version compat ranges, refuse-to-activate on mismatch with the same UX (error codes) as Laravel.
5. **Runtime sandboxing boundaries:** what extensions may access (host DI surface, events, own tables via a scoped migration mechanism) — port whatever boundaries e0-e2 defines; document residual trust model.
6. `core_extensions` registry rows drive everything; admin endpoints for lifecycle (if present in Laravel route inventory — port them).
7. Parity: harness fixtures — a dummy local extension package (path dependency) installed/enabled/disabled/removed with state assertions at each step; restart-to-activate observable; compat-mismatch rejection; rollback-on-failed-install.
8. Commit; contracts regen if new endpoints.

## Verification

- Lifecycle fixture runs green end-to-end against the dummy extension; security invariants (`--ignore-scripts`, no exec at install) verified by inspecting the pnpm invocation in a dry-run log.

## Acceptance criteria

- [ ] Semantics doc reviewed by owner; lifecycle + gates ported; fixture green.

## Ported log

(executing agent fills this in.)
