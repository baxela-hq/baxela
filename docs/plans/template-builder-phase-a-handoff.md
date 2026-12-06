# Template Builder — Phase A handoff (backend Steps A1–A3)

You are implementing the backend of the approved Template Builder plan. This note routes you
through the plan; it does not replace it. **When this note and the plan disagree, the plan
wins.** If you believe the plan itself is wrong, stop, cite the section, and report it.
Changes to the plan go through its owner and its reviewer, not through this note.

## The plan of record

- **File:** `docs/plans/template-builder.md`, revision 11, approved at 9.6/10.
- **Where it lives:** branch `docs/template-builder-plan`, commit `6452f71e`. The working tree
  on `main` carries an identical untracked copy. Read either; they are byte-identical.
- The plan is one self-contained file: §0 review responses, §1 seventy-four verified
  repository facts, §2–§10 the contracts, §11 the build order, §12 every test by identifier,
  §13 the owner decisions, §14 deferred items and risks.

## Scope of this handoff

| In scope | Out of scope |
|---|---|
| **Step A1** — backend foundations | **Step 0** — the owner's spikes (JavaScript-side) |
| **Step A2** — Content integration | **Step A4** — everything in §7.4. **Blocked by D11 (§13). Do not start it.** |
| **Step A3** — editor endpoints | **Steps B, C, D** — workspace, packages, builder app, storefront |

Step names are the plan's. Numeric alias, if you prefer numbers: 1 = Step 0, 2 = A1, 3 = A2,
4 = A3, 5 = A4 (blocked), 6 = B, 7 = C, 8 = D.

Do the steps in order A1 → A2 → A3. Each ends at its gate (§11). Report for review before
starting the next step; the owner reviews diffs separately.

## The hard boundary: D11 and the gate test G1

Step A4 is blocked until the owner approves D11 (§13, §11). Until then:

- **No line of §7.4 is written.** No `layout` key in any export, no transfer class for
  Builder, no `signature` in the export envelope, no `admin/data/*` route.
- §11 lists every transfer-related item and the step that owns it: all of them are A4.
- §11 also states what each of A1–A3 may and may not touch. The short version: A1 may change
  exactly one rule in `ContentTransfer` (a page whose `content` is null exports and imports)
  and nothing else outside the Builder module; A2 may make page deletion and language removal
  delete layouts; A3 stops at the template and editor endpoints.
- **A1 adds the Pest test G1 and it stays green through A3.** Its ten assertions are spelled
  out in §11. G1 is the mechanical check that A1–A3 implemented nothing of §7.4. It is
  removed only in the first commit of A4.
- The three existence probes of A1 (`categoryExists`, `brandExists`,
  `postCategorySlugExists`) serve the validator (§3.4). They are not transfer code. A4 would
  reuse them; you are not building A4.

## The steps

### A1 — Backend foundations

Content (§11): the nine block manifests, the four binding manifests and
`contracts/rich-text.json`; the nullable-`content` migration with the matching rule in
`ContentTransfer`; the Builder module's three tables with `props` as JSON text and no cast;
the layout gateway; the request decoder; the validator and its three existence probes; the
gate test G1.

Read first: §2 (architecture map), §3.1 (canonical document and its limits), §3.3 (manifests
and the four version kinds), §3.5 (the complete validation contract), §4.1–§4.5 (tables,
constraints, tenancy registration, JSON identity and the request decoder), §6.2 (layout
storage), §12 (G1, and test series J and V).

Before any other backend work, §11 orders three things:

1. The manifests and `rich-text.json`, since the PHP validator needs them.
2. The nullable-`content` migration, confirmed on PostgreSQL and SQLite, on a fresh database
   and on one that already ran the original migration (§7.2).
3. A concurrency spike on PostgreSQL: `LayoutGateway::save`, the lock order, the
   reference-change media rule with a generation-backed, a staging, a legacy, a missing and a
   retired medium, and the forked-process test.

Two facts are confirmed before the code that depends on them (§11): `DOMDocument` parses
every case of the rich-text corpus on both engines, and a `props` tree with `{}`, `[]` and
nested empties round-trips with the same types on PostgreSQL and SQLite (§4.5).

Gate: `composer analyse`, then `composer test`, then `pint`; the PostgreSQL leg of the suite.

### A2 — Content integration

Content (§11): the page layout endpoints, through the request decoder; apply-template; the
status endpoint; page deletion and language removal under the lock order; `mediaLockKinds()`
and `withReferenceRowLock()` (§3.6).

Read: §3.6 (media states, the lock of each, the matrix, concurrent deletion), §5.1 and §5.3
(one lock order, why it is sufficient), §6.3 (cross-module access), §7.1–§7.3 (identity,
lifecycle, nullable content, languages, templates), §8.1 (the Content endpoints), §12 (L and
X, and J16–J21).

Gate: the A1 gate, plus the media tests and the JSON identity tests of §12.

### A3 — Editor endpoints

Content (§11): `admin/blocks`, `admin/context`, `admin/bindings/resolve` with its time limit,
the request lifecycle of its budget (§3.4), the test-only fault provider (§12, tests H), and
the template endpoints.

Read: §3.4 (binding providers, the request mapping, the endpoint budget and its guarantee —
including the F82/F83 corrections), §6.1 and §6.4 (the inventory and binding-data gateways),
§8.2–§8.5 (Builder endpoints, authorization, authentication, the preview data path), §12 (E1–
E17, N1–N6, W1–W9, H1–H6, and the Pest side of the currency fixtures).

Before the budget code, §11 orders four facts to be confirmed on PostgreSQL 18: the
before-statement callback stops a provider that runs several slow statements within its
budget; a `SET LOCAL` sent from inside the callback does not run the callback again and a
query listener sees exactly two before each provider statement; PostgreSQL cancels the second
`SET LOCAL` when it exceeds the 25 ms guard; a statement cancelled with SQLSTATE `57014`
leaves the connection usable.

Tests E12–E21 need the test double specified in §12: a connection subclass registered with
`DB::extend()` under the connection's name and installed by `DB::purge()`, plus, from E17 on,
a `Pdo\Pgsql` subclass set through `setPdo()`. Timings are asserted with a 300 ms margin on
PostgreSQL 18. The stub provider is registered only in tests.

H1–H6 send real requests through php-fpm and are designed for CI with a compose override
(`BUILDER_TEST_FAULTS`, a one-worker pool — §12). Build the fault provider and the tests; the
override lives with the CI job, and no shipped compose file sets it.

Gate: the A1 gate, plus the binding and currency tests of §12.

## Repository conventions

- Read `apps/backend/AGENTS.md` before writing code: module structure, Action/Controller
  patterns, error handling, tests. The Builder module follows them.
- Static analysis before the test suite, per the repo convention: `composer analyse`
  (Larastan, level 6), then `composer test`, then `pint`.
- The dev stack is `docker compose up -d` (PostgreSQL 18.7). The suite runs on SQLite and has
  a PostgreSQL leg; both must pass at a step's gate.
- Migrations are dated files under `Modules/*/database/migrations`. The nullable-`content`
  migration is the first `->change()` in this repo — §11 and §14 say to confirm it on both
  engines, with a raw-statement fallback if `->change()` misbehaves.
- **The work happens on a new feature branch, never on `main`.** Cut `feat/template-builder`
  from the tip of `main` before the first commit; the name follows the repo's precedent
  (`feat/multi-tenancy`) and the owner can rename it. `docs/template-builder-plan` carries
  only the plan document — no implementation commits there.
- Conventional commits, enforced by the `commit-msg` hook: `<type>(<scope>): <subject>`,
  scope `backend` (see `docs/COMMIT_CONVENTION.md`). Commit on the feature branch as steps
  land; merging back into `main` is the owner's call, made once when the slice is done, as
  with `feat/multi-tenancy`.

## Machine and environment

This is a 4-core laptop that also runs the desktop session:

- One heavy command at a time; never run test suites, installs or builds concurrently.
- Prefix heavy commands with `nice -n 10`.
- During iteration, scope test runs to the module you are changing; run the full suite once
  before declaring a step done.
- No backend is deployed anywhere. Verify locally (SQLite suite plus the PostgreSQL leg
  against the dev stack). Do not check GitHub Actions; nothing live depends on it.

## What is not yours to solve

- **D8, D10, D11** are owner decisions (§13). D8 is decided after the Step 0 demo; the editor
  panels are Step C. D10 stays open; nothing in A1–A3 builds product picking.
- The editor's save flow, undo/redo, and a block component that crashes are Step C concerns.
  The backend contract they need (revision conflict 409, validation 422, idempotent saves)
  is already in §6.2 and §7.2 — implement exactly that and go no further.
- If you find a plan defect or a contract that cannot be implemented as written: stop, cite
  the section and the line, and report. Do not redesign, and do not "fix" the plan file.

## Done means

- The step's gate passes: `composer analyse`, `composer test`, `pint`, PostgreSQL leg, and
  the step's named test series.
- G1 is green (through A3).
- No changes outside the step's allowed paths (§11 "may / may not").
- The work is reported for review before the next step begins.
