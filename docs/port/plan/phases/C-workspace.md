# Phase C — Monorepo workspace & tooling

Written against MASTER v0.3 · Track: Foundation · **Executor: owner (AI = reviewer/explainer)** · Depends on: A · Parallel with: —

## Goal

Turn the monorepo into a pnpm-workspace repo hosting the future `apps/api` (NestJS) alongside the untouched PHP backend, with shared TS tooling and a running `api` compose service. Owner hand-performs every command to learn the Node toolchain; AI explains and reviews.

## Pre-flight (owner + AI together)

1. Audit current state: do `apps/admin` and `apps/storefront` already share a package manager/lockfile at root, or are they independent installs? Record the answer — it decides whether workspace adoption needs migration of existing lockfiles (if independent, they simply become workspace members now; their node_modules get reinstalled once).
2. **OQ-1 is resolved (round 1) — apply it here:** update `.githooks/commit-msg` + `docs/COMMIT_CONVENTION.md` so `api` = `apps/api` (NestJS) and `api-collections` = the Bruno collection (the hook currently rejects `api-collections` — extend its scope list). **OQ-2 resolved:** keep root `contracts/` (builder) + `packages/contracts` (generated); add the clarifying README note in each.
3. **OQ-10 resolved:** keep turbo (remote caching off). Also verify Node 24 compatibility of sharp and Playwright (`pnpm install` a scratch package; native build check) before pinning.

## Steps (owner executes; AI reviews each)

1. Root `pnpm-workspace.yaml` with members `apps/api`, `apps/admin`, `apps/storefront`, `packages/*`. **Explicitly exclude `apps/backend`** (PHP app) — verify no glob accidentally matches it (`apps/*` would — use explicit member list, not globs, or a `!apps/backend` exclusion; test with `pnpm -r ls`).
2. Root `package.json` (private, `packageManager: pnpm@<pinned>`), `.nvmrc` (**Node 24 LTS** — locked decision #18; supported into April 2028), `engines.node >=24`.
3. Shared tooling at root: `tsconfig.base.json` (strict, ES2023, moduleResolution bundler for apps, declaration paths for `@baxela/*` packages), ESLint flat config base (typescript-eslint, later:nestjs plugin available per package), Prettier config matching repo style (no semicolon churn vs PHP files — prettier scoped to TS/JSON only), `.editorconfig` already exists — keep.
4. Turborepo (`turbo.json`) with tasks: `build`, `typecheck`, `lint`, `test` (no-op for now), `parity` (declared, wired in G). Remote caching OFF.
5. Create `packages/` (empty placeholder README until I) — workspace resolves with zero members fine.
6. Scaffold `apps/api` **by hand** (no `nest new` scaffolding dumped blindly — prefer `nest new --strict --package-manager pnpm` then walk through every generated file and prune/rename what isn't needed; the point is understanding, and the learning exit test below enforces it). Pin `@nestjs/*` to 11.x latest minor.
7. `apps/api/AGENTS.md`: draft the Nest-side conventions doc (structure from MASTER §4, conventions §4 bullets, verification commands, "what to read first"). This file becomes the binding guide for every later executing agent — keep it in sync with MASTER.
8. Compose: add an `api` service to `docker-compose.yml` (node:24 image or a minimal Dockerfile under `infrastructure/docker/develop/api/`), bind-mount `./apps/api`, watch mode (`pnpm --filter api dev`), healthcheck on the future `/health`, joined to `default` network only (not `proxy` yet). Choose a host port that doesn't collide (record it, e.g. 8090). Add `baxela_nest` database creation to the postgres init (or document a one-liner `createdb` step — decide and record).
9. Root README + root AGENTS.md: add the workspace map and the port-plan pointer (`docs/port/plan/MASTER.md`).
10. Commit(s): `build(monorepo): pnpm workspace + turbo + shared ts tooling`, `build(infra): nest api dev service in compose` (scope per OQ-1 outcome).

## Verification

- `pnpm install` from root installs all workspace members; `apps/backend` untouched (no node_modules inside it, `git status` clean apart from intended files).
- `pnpm -r build` and `pnpm -r typecheck` pass (api template only).
- `docker compose up -d api` starts and stays healthy; nothing else in the stack changed behavior.
- Admin/storefront still run (spot-check dev server boots).

## Acceptance criteria

- [ ] Workspace excludes `apps/backend` provably.
- [ ] Owner can explain: workspace resolution, why `pnpm` over `npm` at the root, what turbo does with the task graph, every generated Nest file's purpose.
- [ ] `apps/api/AGENTS.md` v1 committed.
- [ ] OQ-1 applied (hook + convention doc accept `api` for apps/api and `api-collections` for Bruno); OQ-2 READMEs added; Node 24 pinned; sharp+Playwright build verified on it.

## Out of scope

Any application code beyond the boot template (that's D): no TypeORM, no swagger, no modules.

## Ported log

**2026-12-07 (Phase C executed, ZCode agent, branch `port/c-workspace` off `main` @ 6b3561bf):**

- **Scope changed to a delta job:** the owner's template-builder work already landed a pnpm workspace on main (members: storefront, builder, packages/*; root package.json + lockfile). C added only what was missing.
- Delivered: `apps/api` workspace member; root tooling (turbo 2.11, tsconfig.base, eslint flat base, prettier, `.nvmrc` 24); apps/api Nest 11 scaffold (boot-verified: `GET /api/v1` → `{"app":"baxela-api","status":"phase-c-scaffold"}`) + `apps/api/AGENTS.md`; compose `api` dev service (node:24, loopback 8090, repo-root mount per the builder-service pattern); OQ-1 applied (hook + convention doc now split `api` / `api-collections`); OQ-2 contracts README; root AGENTS.md updated.
- **Deviations/decisions:** (1) admin NOT added to workspace members (owner's deliberate scoping — integration deferred to owner); (2) local port default 8090, not 3000 — host 3000 is the storefront container (collision found during boot test); (3) `.nvmrc` pins 24 but local toolchain runs node 22.22 — engines left unpinned, containers are the node:24 runtime; (4) compose `api` service has no healthcheck yet (needs D's `/health`); boot verified locally instead of `compose up` to avoid touching the owner's running stack; (5) full `pnpm -r build` NOT run (storefront/builder builds are the owner's existing flow; api typecheck/build/lint green); (6) sharp/Playwright node-24 validation deferred to D/M (no api Dockerfile yet).
- Exit criteria "owner can explain every file" **dropped** (decision #8 amended — owner ordered full agent execution).

