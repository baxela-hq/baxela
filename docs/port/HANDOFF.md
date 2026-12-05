# Baxela → NestJS Port — Research Handoff Note

Context from a planning session (2026-12). New sessions should treat this as the starting point.

## Decision already made (do not re-litigate)

- **Baxela backend will be ported from Laravel to NestJS/TypeScript.** Motivation: PHP talent-pool decline (Laravel announced Go/Rust betas Dec 2026), TS-unified monorepo story (admin=React, storefront=Next.js), contributor/extension-author funnel.
- **No more PHP→Go/Rust exit ramps.** NestJS is the destination; Laravel Go/Rust are observed as curiosities only.
- **Port first, public announcement after.** Nothing is deployed yet → big-bang port on a branch (no strangler needed). Laravel freezes per-module as each module ports.
- **Extension ecosystem re-bets on TS/npm** (was composer/PHP): extensions = npm packages, `baxela:install`-equivalent command wraps `pnpm add --ignore-scripts`, host-driven install hook, restart-to-activate, type+compat gates, rollback discipline preserved. Marketplace gains a read-only npm-registry facade (post-launch OK).
- User continues Laravel development until NestJS research is done; then per-module freeze applies.

## Measured facts (from code analysis of apps/backend)

- 22 modules (nwidart), ~130k LOC production PHP, ~41k LOC Pest tests (256 files), 3,128 source files.
- 438 controllers, 399 Actions, 120 models, ~105 migrations, 439 declared routes.
- Packages needing equivalents: Sanctum (→ opaque DB tokens + custom guard), spatie/permission (→ @casl/ability), spatie/query-builder (→ custom ~300 LOC service, contract-critical), Scout+Meilisearch (→ official JS client), Reverb (→ @nestjs/websockets+socket.io), Stripe (official SDK), mpdf, otplib for 2FA, sharp for images, web-push, @sentry/nestjs, @nestjs/swagger replaces Scramble. ORM decision: **TypeORM data-mapper** (vs Prisma/Drizzle). Tests: **vitest** workspace projects (one per module), SQLite+PG dual suites like today. Faker: @faker-js/faker.
- Seeders are DI-aware, tenant-scoped, module-composed → port as @Injectable() classes + one `db:seed` nest-commander command + explicit SEED_ORDER; split reference (upsert, prod-safe, per-tenant at creation) vs demo (dev-only) seeds.
- Shared objects across 3 apps: ~30 core domain types currently hand-mirrored in admin (455 types) and storefront (128 types) → replaced by `packages/contracts` generated from NestJS swagger (openapi-typescript). Contracts package = week-1 deliverable and drift alarm.

## Roadmap skeleton (9 phases)

P0 decisions/ADRs + extract real module import graph (grep `use Modules\`) + pilot = Contact module (1.7k LOC) → P1 scaffold `apps/api` in monorepo (pnpm workspaces + turbo), tooling, TypeORM dual-DB, contracts package, CI → P2 Core kernel only (exceptions+filter, query-builder service, pagination, gateway interfaces) + Contact pilot → P3 Tenant (4.2k) → P4 Auth (8.4k)/User/Setting (Sanctum-parity guard, CASL RBAC, 2FA) → P5 Media then Catalog (27.8k, sub-sliced) → P6 Cart→Discount→Tax→Shipping→Inventory→Payment→Order (dependency order; port IdempotencyKey early) → P7 Content/Menu/Notification/Webhooks/Support/Audit/Transfer (+ event-emitter, websockets, push) → P8 console commands (nest-commander), Meilisearch, extension system LAST → P9 cutover gates: full Pest suite green (SQLite+PG), full Bruno collection green, contracts diff clean, freeze Laravel at v1 tag, regenerate module dependency graph.

Per-module loop: read module → migrations/entities → factories/seeders → DTOs/resources → actions→services → controllers → events/jobs → port Pest suite → Bruno verify → contracts regen. Steps 8–10 are the human QA — never skipped.

## User's chosen working style (important)

- **Slow, deliberate, no AI-generated architecture.** User hand-writes the initial NestJS app to learn properly; AI = explainer/reviewer, never generator during learning phase.
- Research phase before any port work. Exit criteria: (1) hand-scaffold Nest app + explain every file; (2) micro-PoC (~300–500 LOC: entity, DTO, guard, event, BullMQ job, cron, filter, e2e — not Baxela); (3) user-written Laravel→Nest bridge table; (4) ADRs drafted (ORM, validation, auth tokens, RBAC, query-builder); (5) module import graph extracted; (6) optional Contact pilot calibration.
- Learn from: official NestJS docs first, then ONE fundamentals course (official Kamil Myśliwiec course or Michael Guay free YouTube), then build.

## Token/cost planning

- Port ≈ 60–100M gross tokens (~80M realistic); Z.ai coding plan Lite $18 = ~2,000–2,200 turns/month (≈50% of the job); Pro $80 covers it quota-wise. Calendar: port realistically 2–3 months solo AI-assisted (user hopes 1–2; treat as stretch).

## Competitive context (for positioning, later)

- Node OSS commerce: Medusa (largest, REST, MIT), Vendure (NestJS, GraphQL, open-core). Baxela's slot = complete platform (storefront+admin+backend+tenancy+deep i18n+curated marketplace) — no OSS Node rival occupies it. Planned differentiator post-port: template & block editor (blocks as npm marketplace items, install-time loading, executable-storefront-code trust model). Medusa's strength is its plugin economy → Baxela's marketplace is the wedge; aim for 10–20 quality extensions before making noise.
