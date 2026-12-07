# AGENTS.md

Guidelines for AI agents working in this repository. Read this before making changes.

## Repository Overview

**Baxela** — monorepo hosting an e-commerce platform as multiple apps:

```
apps/
  backend/     # Laravel API (modular monolith) — being ported, per-module frozen
  api/         # NestJS API — the port target (docs/port/plan/MASTER.md)
  admin/       # React + Vite admin panel
  storefront/  # Next.js storefront
  builder/     # Template builder editor app
api/           # Bruno API collections
packages/      # Workspace libraries (block-kit, blocks; contracts + parity coming)
docs/          # Documentation
infrastructure/
  docker/      # Docker build assets per environment (Dockerfiles, nginx, php.ini)
docker-compose.yml         # Develop stack (default): docker compose up -d
docker-compose.prod.yml    # Production stack (single-server deploy)
```

## Agent Guidelines Index

Each app keeps its own `AGENTS.md` with app-specific conventions. Read the relevant one before touching that app:

- `apps/backend/AGENTS.md` — Laravel/backend conventions: module structure, Action/Controller patterns, error handling, tests.
- `apps/api/AGENTS.md` — NestJS conventions for the backend port: structure, audiences, error envelope, parity verification.
- `apps/admin/AGENTS.md` — React/TypeScript conventions: feature layout, data tables, i18n, commit tooling.
- `apps/storefront/AGENTS.md` — Next.js storefront conventions.

The **Git Conventions** below are monorepo-level and take precedence over per-app `AGENTS.md` sections that define their own commit-scope rules.

## Module dependency graph

`docs/module-dependency-graph.html` is a generated, interactive snapshot of the platform's architecture — backend modules, admin feature areas, and storefront parts with their cross-references, aggregated from the codegraph index. It is linked from the README.

- **Regenerate it after each version release**, and after structural changes (a backend module or admin feature area is added, renamed, or removed): `python3 scripts/generate-module-graph.py`. Requires the `codegraph` CLI (`pnpm add -g @colbymchenry/codegraph`) — the script rebuilds the index itself.
- Never hand-edit the page's embedded `var DATA = ...` line; it is a build artifact. Change the generator script or the page chrome instead.
- Commit updates as `docs(monorepo): regenerate module dependency graph`.

## Git Conventions

- Conventional commits: `<type>(<scope>): <subject>`, enforced by a local `commit-msg` git hook (`.githooks/commit-msg`) — `docs/COMMIT_CONVENTION.md` is the authoritative spec. Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `style`, `test`, `build`, `chore`, `ci`, `revert`.
- **Scope is the app** the change belongs to: `backend` (Laravel), `api` (the NestJS app in `apps/api`), `api-collections` (the Bruno collection in `api/`), `admin`, `storefront`, `builder`, or `infra` for `infrastructure/` and other root-level changes (root config, CI, etc.).
- For a deeper change, append the app's module/feature after a slash — e.g. `feat(backend/catalog): ...` or `fix(admin/auth): ...`. The app scope stays primary so a commit's target is identifiable from the subject alone.
- Root-level changes that touch neither an app nor `infrastructure/` use a root scope: `monorepo`, `deps`, `compose`, or `packages` (the shared `packages/` workspace libraries).
- Examples:
  - `feat(backend/catalog): add product shipping dimensions`
  - `fix(admin): handle expired tokens on sign-in`
  - `chore(api): add Bruno collection for media endpoints`
  - `build(infra): add mysql healthcheck to compose`
- Enable the hook once after cloning with `sh scripts/install-hooks.sh`.
- Only commit when explicitly asked.