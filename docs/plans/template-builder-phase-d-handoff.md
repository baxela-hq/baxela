# Template Builder — Phase D handoff (storefront renderer, admin links, Docker services)

You are implementing **Step D**, the last buildable phase of the approved Template Builder
plan. After your round, this session reviews the phase senior-level. The plan
(`docs/plans/template-builder.md`, rev 11) wins on every disagreement. One exception from
Phase C applies: Step D is allowed exactly **one** backend-file change — the
`builder:media-origins` artisan command (§11 Step D row). Nothing else backend.

## State you inherit

- Branch `feat/template-builder`, tip `3a29d960` or later, pushed to GitHub **as a backup
  only**: keep pushing your commits as you go, never check anything on GitHub (no `gh`,
  no Actions), never push other branches, never open PRs. **Start from the current tip
  and never force-push** — rebase your own unpushed commits onto a moved tip; only the
  reviewer may rewrite pushed history. (Phase C began from a stale base and force-pushed
  the owner's D11 decision out of the backup; the rule exists because of that.)
- Complete and review-approved: A1–A3 (backend), B (workspace), C (block-kit, blocks,
  builder app — 202 tests green, editor saves/reloads/previews verified live).
- D11 is **approved** (2026-12-06) and A4 is scheduled as the last build step **after
  Phase D** — do not start it; G1 stays in the suite until then.
- No backend tests, ever (§12 opening decision) — with the one D exception noted in
  Task 4: `composer analyse` runs once over the artisan command, since D really does
  change a backend file.
- Carry-overs from Phase C that belong to you: the storefront `tsconfig` target bump
  (ES2017 → ES2020 or later; `block-kit/src/money.ts` uses BigInt literals), and the
  tracked `apps/backend/.env.example` CORS entries for the builder origin (`:3001` dev,
  plus the production builder origin from the prod compose file). The local gitignored
  `.env` was already extended for the Phase C gate.

## Read first

- **§9** in full: the rendering pipeline (§9.1), the storefront page host code (§9.2),
  caching (§9.3), the Server/Client split (§9.4), and the storefront changes list
  (§9.5). **§10.3**: the required changes table — the admin builds'
  `VITE_BUILDER_URL`, the `builder:media-origins` command, the builder Docker services,
  and the CI rows. **§8.6**: the builder API origin, CORS, and the CSP (including the
  `script-src` erratum the phase C review recorded in the plan). **§12**: the Q series
  (origins) and the H series (php-fpm lifecycle).

## Task 1 — the storefront renderer (§9.1, §9.2, §9.5)

- Wire layouts into the storefront page route: a page with a saved layout renders
  through `BlockRenderer` with `resolveBindings`, the money values from `createMoney`
  with `reportCurrencyFailure` passed to **both** calls (§3.7), and
  `LiveBlockCapabilitiesProvider` (§9.2 is the reference code).
- A page without a layout keeps rendering legacy `content` exactly as today
  (§7.2: "the storefront already reads `page.content ?? \"\"`"). The public page
  resource already carries `layout` and `media` (built in A2).
- The storefront tsconfig target bump (carry-over above). Verify with a real
  storefront build after the bump.
- Storefront CSP needs no builder origin — the storefront never calls the builder API.
  Do not touch its CSP.

## Task 2 — admin links and `VITE_BUILDER_URL` (§10.3, §1.68)

- "Open in Builder" links in the admin panel, built from `VITE_BUILDER_URL`.
- The variable declared and exported in the **production admin Dockerfile** beside the
  seven existing arguments and before `pnpm build` (§1.68: an undeclared compose build
  argument never reaches the build), and passed as environment in the **develop compose**
  admin service.
- The admin's own lockfile/pnpm setup is untouched (§10.1), as proven in Phase B.

## Task 3 — the builder Docker services (§10.3)

- **Production builder image**: standalone output from the root workspace, mirroring the
  storefront Dockerfile's Phase B shape — root manifests + `.npmrc` copied in, corepack +
  pnpm-store BuildKit cache mounts, `pnpm --filter builder build`, standalone copied to
  the runtime path, `NEXT_PUBLIC_API_BASE_URL` as a build ARG (a missing variable must
  fail the build, per the Phase C-verified Q12 behaviour), the per-Dockerfile ignore
  whitelist (workspace manifests, `.npmrc`, `apps/builder` only).
- **Develop builder compose service**: on the `frontend` profile, host port `:3001`,
  repo-root mount, anonymous volumes for `node_modules`/`.next`, the same stamp-check
  entrypoint pattern as the storefront, `user: "0:0"` (SELinux finding). Keep the
  host-run `pnpm dev` path working too (`apps/builder/README`).
- `docker-compose.prod.yml` gains the builder service per §10.3.
- After any mount/volume arrangement change: renew the anonymous volumes once
  (§ from the develop README — the Phase B crash-loop lesson).

## Task 4 — `builder:media-origins` (§8.6, §11 Step D row)

The artisan command in the Builder module that prints the origins the backend will
actually use (API origin from `APP_URL`, the storefront origin, S3/CDN origins from the
storage disk config — §1.66). The editor's CSP banner (§8.6) and the Q series already
consume this list conceptually; the command is the operator-facing source of truth. It
is the **one sanctioned backend-file change** in this phase:

- `composer analyse` runs once over it (§12's rule for backend changes — this is the
  only backend file D touches).
- **No backend tests** for it (§12 decision stands); its output is verified by running
  it against the dev stack and cross-checking the origins the builder's CSP tests
  assume.
- The tracked `.env.example` CORS entries (carry-over above) land with this task.

## Task 5 — the H series locally, and the CI wiring as code (§12)

The H tests (H1–H6) were built in A3 and skip without the override. Run them **once
locally** through the compose override described in §12 (`BUILDER_TEST_FAULTS=1`,
`pm = static`, `pm.max_children = 1`, the `X-Test-Worker` header): a dead request, then
normal requests through the same worker. The override file lives with the CI job's
directory (never in a shipped compose file), and the CI workflow gains the builder/H job
**as code only** — its results are never observed on GitHub.

If the local php-fpm arrangement cannot run the H series for an environmental reason,
stop and report — H is part of D's gate, not optional.

## Step 0 close-out

Step 0's workspace and CLI questions are answered (spike branch `b1eaf53f`; commit
`f85c559f` — Puck core never imports its CLI at runtime). Close the record:

- Confirm `docs/plans/` carries the recorded results for spikes 1 (Puck at runtime) and
  3 (Server Component architecture) — Phase C's implementation and tests are the
  evidence; write the two short result files if they are missing.
- Produce the **Persian demo evidence** for D8 (recorded walkthrough of the editor in
  `fa`: canvas mirrored, sidebar strings Persian, a block edited and saved). Hand it to
  the owner — **D8 stays the owner's decision**; do not flip any setting based on it.

## The gate (§11, Step D row), run locally

1. Storefront pages render from saved layouts through the new renderer — browser check:
   edit a layout in the builder, save, load the storefront page, see the edit; a legacy
   `content` page still renders.
2. Q series green (builder TS tests; origin tests Q1–Q22).
3. **H1–H6 executed** through the local override.
4. All three production images build (storefront, admin, builder) — admin unchanged
   behaviour, builder is new.
5. The e2e compose stack boots with the builder service included, and
   `builder:media-origins` prints the expected origins.
6. `composer analyse` clean (the command is the only backend change); no backend test
   runs.

## Rules

- Conventional commits on `feat/template-builder`; committing as you go is sanctioned;
  backup pushes as you go; never check GitHub; never push other branches; no PRs; start
  from the current tip; never force-push.
- Frozen: the six confirmed manifests, the plan document (reviewer-owned; report needed
  changes instead), `docs/port/`, `main`, A4/§7.4 (approved, scheduled after you).
- D8 and D10 stay owner decisions. Do not guess RTL beyond inheriting the editor
  direction from the language, which Phase C already built.
- Heavy commands one at a time; `nice -n 10` per the global default unless the owner
  lifts it for this phase.
- When done: write the round note with gate evidence and commands
  (`docs/plans/template-builder-phase-d-review-note.md`), push as backup, and stop for
  review.
