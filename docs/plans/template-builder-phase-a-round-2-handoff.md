# Template Builder — Phase A round 2 (completion) handoff

You finished the A1–A3 build; an independent verification pass confirmed its gates. This
note is your round 2: close the remaining gap to the plan's gates, fix the test
environment, and put the work on its branch. It supplements the round 1 notes; the plan
(`docs/plans/template-builder.md`, rev 11) still wins on every disagreement.

Background reading, in this order:

1. `docs/plans/template-builder-phase-a-handoff.md` — the original handoff (scope, D11
   boundary, conventions, machine rules). Everything there still applies.
2. `docs/plans/template-builder-phase-a-review-note.md` — your round 1 note.
3. The verification verdict that follows, and §12 of the plan for every test you are about
   to write.

## Verification verdict on round 1 (already done, no action)

`composer analyse` clean; full SQLite suite **1920 passed / 26 skipped / 0 failed** (~11
min, container); scoped Builder + Content suites 173 passed / 4 skipped (the skips are the
CI-only H tests); PostgreSQL scoped legs pass; the two `StoreIdentitySettingsTest`
failures reproduce on PostgreSQL in isolation and no `Setting` file is in the diff —
assessed pre-existing, left alone. G1 green; no §7.4 code anywhere; the single
`ContentTransfer` change is exactly the nullable-content rule.

## Task 0 — move the work onto `feat/template-builder` (owner's instruction)

The work is currently an uncommitted diff on `main`. The owner has decided: **move the
changes to `feat/template-builder` and develop this feature on that branch.** The branch
is not optional — do no round 2 work on `main`.

1. `git checkout -b feat/template-builder` from the current `main` tip (the diff travels
   with the checkout).
2. Commit the work on the branch, in logical commits where the file split is clean —
   roughly: the `docs/plans/*` documents, then A1 (contracts, migration, Builder module
   foundations, G1), A2 (Content integration, media locks), A3 (editor endpoints,
   bindings, templates). If a clean per-step split is not possible, one `feat(backend)`
   commit is acceptable. Conventional commits, scope `backend` (or `monorepo` for the
   docs), hook enforced.
3. Stay on `feat/template-builder` for round 2. Commits as work lands are now sanctioned;
   merging into `main` remains the owner's call.
4. The plan branch `docs/template-builder-plan` still carries only the plan document —
   do not push implementation there, and do not push `feat/template-builder` anywhere
   unless the owner asks.

## Task 1 — the missing §12 test series (the substance of round 2)

Round 1 implemented E1, E3–E9, W8/W9. The A3 gate names "the binding and currency tests of
§12", and the following are still missing. Write them exactly as §12 specifies — setups,
expected outcomes, and the timing margins (300 ms on PostgreSQL 18) are all in the plan;
do not redesign them:

- **E2** (four sources, deadline boundary), **E10–E14** (controlled clock; delayed
  installations; the guard enforced by PostgreSQL).
- **E15–E21** — the F82/F83 tests: delayed `beginTransaction()`, a request that outlives
  its budget while waiting, the commit outside the budget, the twelve-source round-trip
  counts (E18/E19), a later guard inheriting the previous statement's duration afresh
  (E20), a new transaction starting at the session default (E21). §12 specifies the test
  double: a connection subclass registered with `DB::extend()` under the connection's name
  and installed by `DB::purge()`, overriding `statement()` and `beginTransaction()`, and,
  from E17 on, a `Pdo\Pgsql` subclass set through `setPdo()` whose `commit()`/`rollBack()`
  can wait and record.
- **N1–N6** — connection isolation: two or more requests in one PHP process on one
  connection object.
- **W1–W7** — worker lifecycle through the harness `tests/Support/WorkerLifecycle`
  (kernel-driven requests, one connection object, forked children for W4/W5). W8/W9 exist.

Run the timing-sensitive tests on PostgreSQL (the dev stack), not only SQLite; SQLite runs
the suite but several of these tests assert PostgreSQL behaviour. When you are done, the
E, N and W series are complete, H1–H6 stay built-and-skipping locally (CI-only, per the
plan), and G1 is still green.

## Task 2 — fix the `contracts/` resolution in the container

Round 1 needed a manual copy of `contracts/` to `/var/contracts` inside the `app`
container. That is container state a fresh container or CI will not have. Fix it
properly, in one of these forms (pick the cleanest):

- add a read-only compose mount of the repo root's `contracts/` into the `app` service, or
- make the resolution path work from `apps/backend` inside the container (the
  `base_path('../../contracts')` assumption breaks because the mount is `apps/backend`
  only).

Remove the manual `/var/contracts` copy as part of the fix, and verify the full SQLite
suite plus one PostgreSQL leg still pass with it gone. Document the chosen mechanism in
one line in the module's README or the backend AGENTS.md if either mentions contracts.

## Task 3 — generate the golden response fixtures from the live endpoints

§12 prescribes the golden files in `contracts/fixtures/responses/` being produced from the
real public endpoints, not hand-authored. Build the small artisan command or test-time
producer that renders each provider's golden file through the actual gateway actions
(§3.4 examples become expectations, not sources), regenerate the fixtures with it, and
keep the resolver's output contract tests (O1–O11) diffing against the generated files.
If a generated fixture disagrees with a hand-authored one, the endpoint wins — but say so
in your round 2 note, with the diff.

## Task 4 — move `LayoutMediaReferences` to Core

Content currently imports Builder's `LayoutMediaReferences` to extract media references
from not-yet-saved documents. §6.3 keeps cross-module traffic on Core contracts. Move the
class to `Modules/Core` beside the other layout contracts, point both modules at the Core
location, and leave the Builder module free of any import from Content.

## Frozen — do not touch

- **The six invented block manifests** (`rich-text`, `category-showcase`, `brand-row`,
  `featured-posts`, `promo-banner`, `faq`) await the owner's field-by-field confirmation.
  Do not change their fields in round 2.
- **G1 and the D11 boundary** — nothing of §7.4, ever, until D11 is approved.
- **The Setting module** — its PostgreSQL failures are pre-existing and outside this
  phase. Do not fix them; if you happen to obtain the clean-tree proof that was blocked by
  network last time, include it in your note, otherwise say nothing new about it.
- The template-gateway-in-A2 deviation stays as built; no rework.
- The plan document itself — changes go through its owner and reviewer, not through you.

## Done means

1. The work is committed on `feat/template-builder` (Task 0).
2. E, N and W series complete and green; H stays CI-only; G1 green; `composer analyse`
   clean; full SQLite suite green; PostgreSQL legs green except the two known pre-existing
   Setting failures.
3. `contracts/` resolves without manual container state; the golden fixtures are
   generated; `LayoutMediaReferences` lives in Core.
4. You update `docs/plans/template-builder-phase-a-review-note.md` (or append a round 2
   section) with: what changed, the new gate numbers, the golden-fixture diffs if any, and
   anything you want the reviewer to look at. No commit or push beyond the branch without
   the owner's word.
