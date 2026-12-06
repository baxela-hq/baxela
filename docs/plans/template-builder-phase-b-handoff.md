# Template Builder — Phase B handoff (workspace migration, storefront only)

You are implementing **Step B** of the approved Template Builder plan. After your round,
this session reviews the diff senior-level before Step C is considered — that is the
workflow now: **another model implements, this session reviews each phase.** The plan
(`docs/plans/template-builder.md`, rev 11) wins on every disagreement.

## State you inherit

- Branch `feat/template-builder`, nine commits ahead of `main`, tip `ec54051f`. Phase A
  (A1–A3) is complete, gated and sealed; the six block manifests are owner-confirmed
  (`ec54051f` records it). Nothing is pushed; do not push.
- Phase A was rebased after review: hashes `e5c41a8b`, `263cddcf`, `dfd60554` cited in
  older notes are now `7a935a74`, `2684e3f4`, `ec54051f`.
- The NestJS port plan that once landed here lives on its own branch,
  `docs/nestjs-port-plan`. **Never touch `docs/port/`**, and keep it out of every commit.
- The two pre-existing PostgreSQL failures (`StoreIdentitySettingsTest`, PostSeeder
  ordering) are known and out of scope. Do not fix them.

## Read first

- **§10** in full: the inventory (§10.1 — per-app pnpm versions, the storefront's
  `output: "standalone"`, no `transpilePackages`), the decision **D6** (§10.2 — one root
  workspace, pnpm 11.21.0, the storefront's own lockfile and workspace file removed), the
  required changes table (§10.3), and the dependency pins (§10.4).
- **§11**: the Step B row, its gate, and the risk row "Root workspace changes the
  storefront's build and image — Step B is isolated and gated".
- The facts §10.1 restates matter: the admin keeps **its own lockfile** and `pnpm@10` in
  its Dockerfile; the storefront pins `pnpm@11.21.0`; the root workspace pins
  `pnpm@11.21.0`. Do not homogenise the admin's setup — the gate requires its image to
  keep building as-is.

## Scope: exactly Step B

| In scope | Out of scope (later steps) |
|---|---|
| Root workspace files: `pnpm-workspace.yaml`, root `package.json`, pnpm pin/config | `packages/**` and `apps/builder` joining the workspace — **Step C** |
| Storefront: own lockfile and workspace file removed; root install | `transpilePackages` in the storefront — **Step C** |
| `infrastructure/docker/production/storefront/Dockerfile` + ignore file: admit the root manifests; install at root; `pnpm --filter storefront build`; copy `.next/standalone/apps/storefront/…` | `VITE_BUILDER_URL` in the admin builds — **Step D** |
| Develop compose/dev-container changes per §10.3: mount only `apps/<app>`; install when a lockfile is newer than its stamp file | Builder Docker services — **Step D** |
| CI workflows: storefront jobs move to root install; **admin job unchanged**; e2e job boots the compose stack | CI jobs for builder and packages — **C/D** |

`output: "standalone"` stays. The admin app is not migrated — it keeps building from its
own directory exactly as today, and the gate proves it.

## Task 0 — the workspace spike first (Step 0, question 4)

Step 0 never ran: it is owner-run, and only its workspace question blocks you. So before
touching the real files, run **spike 4** (§11) on a throwaway branch: a root pnpm 11
workspace with the storefront in it, Next standalone output through `pnpm --filter
storefront build`, and a production-style image build from the root. Record the result —
what worked, what surprised you — in a short file on the throwaway branch (never merged;
name it after Step 0). If the spike is clean, apply the same shape for real under Task 1
and say so in your round note. If it is not clean, stop and report — that is a plan
outcome, not a failure.

## Task 1 — the migration

Apply §10.3's Step B rows on `feat/template-builder`. Commit in logical pieces
(`build(monorepo)`, `build(storefront)`, `ci` — conventional commits; the hook enforces
subject rules). Fold in one small docs fix: the review-note State line still says
"5 commits" — correct it to the post-strip count (nine).

## The gate, run locally

The plan's gate reads "CI green; storefront and admin images build; e2e stack boots".
This repository's rule is that CI is not chased — nothing is deployed — so you prove the
same three things locally:

**Owner decision, all apps, all phases (owner, 2026-12-06): no GitHub-side checks at
all.** Do not use the GitHub CLI (`gh`) or GitHub Actions anywhere in this plan — no
`gh run`, `gh api`, no CI status, no run logs, no annotations — for **any** of the three
apps: admin, storefront, or the new builder. Not in Step B, and not in C or D. Every
gate in this plan is proven locally, by the checks listed below. The CI workflow *file
edits* of §10.3 still land with the branch (they are cheap and will be exercised when
the branch eventually merges) — but their results are never observed or chased from
here.

1. `pnpm install` at the root resolves with the workspace policy of §10.2 (one root
   lockfile policy; the storefront's removed).
2. The **storefront production image** and the **admin production image** both build
   (`docker build` the two Dockerfiles §10.3 names). Admin must come out unchanged in
   behaviour.
3. The **e2e compose stack boots**: `docker compose up -d` with the storefront served
   through the new arrangement, plus the backend, and the storefront answers.
4. The storefront's own checks pass through the workspace: lint and tests
   (`pnpm --filter storefront …`), and `next build` succeeds with standalone output.
5. The admin dev container still works (its stamp-file install per §10.3).

Heavy commands — image builds above all — stay **one at a time** on this 4-core laptop;
never run two concurrently. The owner has lifted the `nice -n 10` prefix for this phase
(nothing else is running on the machine), so run heavy commands at full speed — this
deliberately overrides the global AGENTS.md default for the duration of Step B. Scope
checks during iteration; run the full set once at the end.

**Reviewer addition, already done (do not redo):** the reviewer committed
`d0977836` — a project-root `.npmrc` with the owner's network-tolerance settings
(`strict-ssl=false`, 10-minute timeout, 5 retries with 20–180 s windows), replicating the
host config whose absence killed the spike's image build at 452/454 packages. Your Task 1
obligation is only to make the storefront Dockerfile's copy list **admit this `.npmrc`**
alongside the root manifests, and keep addition 2 (BuildKit cache mount) and 3 (root-user
pattern) as instructed.

## Rules

- **No backend tests, ever, for the rest of this plan** (owner decision, 2026-12-06, recorded
  at the top of §12): the backend is slated for the NestJS port, so B, C and D neither run
  the Pest suite (`composer test`, `pest`, `artisan test`) as gates or sanity checks, nor
  fix or investigate backend test failures — including the two known pre-existing
  PostgreSQL failures. The A1–A3 suites and G1 stay in the tree untouched; G1 is not run
  again unless D11 is approved and A4 begins. Frontend and deployment verification
  (lint, typecheck, storefront tests, image builds, compose stack) is your whole gate.
- **No GitHub CLI, no GitHub Actions checks — for admin, storefront, and builder alike**
  (owner decision above). All verification is local.
- Conventional commits on `feat/template-builder`; committing as you go is sanctioned;
  **no pushes**; no rebases of landed history.
- Do not start Step C, D, A4, or the rest of Step 0 (Puck runtime, Persian demo, Server
  Components, CLI — owner-run, and they gate Step C, not you).
- Do not modify the plan, the confirmed manifests, `docs/port/`, or `main`.
- If the migration cannot hold the gate — standalone output breaks, the admin image
  drifts, dev containers fight the mount scheme — stop and report with the evidence.
  That is a valid round outcome; §14 lists this exact risk.

## Done means

1. The spike result recorded (Task 0), the migration committed (Task 1, including the
   docs fix), all five gate checks green and pasted into your round note with the
   commands you ran.
2. A short round note appended to
   `docs/plans/template-builder-phase-a-review-note.md` (or a new `…-phase-b-review-note.md`)
   saying what changed, what you verified, and anything you want the reviewer to look at.
3. Report and stop. Phase review happens in this session before Step C starts.
