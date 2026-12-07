# Phase A — Research, learning & ADRs

Written against MASTER v0.3 · Track: Foundation · **Executor: owner (AI = explainer/reviewer, never generator)** · Depends on: — · Parallel with: B

## Goal

Build the owner's NestJS/Node/TypeScript mental model to the point where every file in `apps/api` can be explained by the owner, and lock the port's architecture decisions as written ADRs. This phase is the handoff note's "research phase"; its exit criteria are copied there and expanded here. No Baxela code is written.

## Required reading (owner, in order)

1. NestJS official docs — fundamentals first: overview, controllers, providers, modules, middleware, pipes, guards, interceptors, filters, custom decorators. Then: techniques (validation, transformers, queues, task scheduling, events, configuration, async-local-storage patterns), security (authentication, authorization, helmet/cors/rate-limiting), CLI, OpenAPI/Swagger, WebSockets, microservices-extras are out of scope.
2. Exactly ONE fundamentals course end-to-end (official Kamil Myśliwiec course OR Michael Guay's free YouTube NestJS series — pick one, finish it). Do not course-hop.
3. Node essentials as they surface: module systems (CJS/ESM), event loop mental model, streams/buffers (Media phase will need them), `AsyncLocalStorage`.
4. TypeORM docs: entities, relations, repositories, migrations, subscribers, naming strategies, transaction managers/query runners.
5. Skim (no deep dive yet): BullMQ, @casl/ability, nest-commander, socket.io server API, class-validator/class-transformer.

## Deliverables

### A1. Micro-PoC (owner-written, ~300–500 LOC, NOT Baxela code)

A tiny standalone Nest app in a scratch repo/folder (never committed to this monorepo) exercising, in the order listed:

1. Bootstrap + module wiring (root module + one feature module).
2. TypeORM entity (Postgres, SnakeNamingStrategy) + migration + repository.
3. DTO with class-validator + global ValidationPipe (whitelist, transform).
4. Custom guard + a fake bearer-token check.
5. Custom exception filter returning a fixed JSON error envelope.
6. Event via @nestjs/event-emitter, emitted and listened across modules.
7. A BullMQ job (queue + worker process) with retry.
8. A @nestjs/schedule cron tick.
9. One e2e-style request test against the running app (supertest or plain fetch — this one check is allowed; it is not "writing the test suite").
10. Swagger module exposing the PoC route.

Owner must be able to explain every line. AI reviews on request, points at gaps, never writes files.

### A2. Laravel→Nest bridge table (owner-written, committed to `docs/port/`)

A two-column mapping of every Laravel concept used by Baxela to its NestJS counterpart as decided in MASTER §2/§4 — e.g. ServiceProvider → Module class + providers/exports; FormRequest → DTO + ValidationPipe; JsonResource → transformer mapper; invokable Action → injectable action class; Middleware → Nest middleware/guard/interceptor (say which per case); policy/permission middleware → permission guard; events/listeners → event-emitter + listeners; jobs → BullMQ processors; artisan commands → nest-commander; migrations → TypeORM migrations; Eloquent scopes → repository/query-service methods; `DB::transaction` → query-runner transactions; Sanctum → core token service; spatie/query-builder → core QueryService; lang files → i18n maps. AI reviews for wrong equivalences.

### A3. ADRs (drafted by owner with AI as reviewer; committed to `docs/port/adr/`)

Each ADR = context, decision, consequences, one page:

- ADR-001 ORM: TypeORM data-mapper (locked; record rationale + rejected alternatives).
- ADR-002 Validation & serialization: class-validator/class-transformer, fixed-shape payloads, `sometimes` ban.
- ADR-003 Token auth: personal_access_tokens reuse, opaque tokens, hashing, issuance/verification service design.
- ADR-004 RBAC: permission tables → @casl/ability factories; route-name-derived permissions; super-admin bypass.
- ADR-005 QueryService: custom spatie/laravel-query-builder parity (param format, operators, pagination shape).
- ADR-006 Error envelope: exception classes, error-code enums, lang resolution, global filter, exact JSON shape.
- ADR-007 Queue: BullMQ on Redis replacing Laravel db-queue; mapping table for tries/backoff/delayed/batches (feeds OQ-8).
- ADR-008 Module boundaries: Nest module graph mirrors Laravel modules; cross-module access only via core gateway interfaces/events; DI public/private surfaces.
- ADR-009 DDL parity & migration ownership for `baxela_nest` (resolves OQ-4/OQ-9 direction; final call may move to review).
- ADR-010 Realtime strategy — OQ-7 is RESOLVED (round 1): socket.io + client swap; the ADR records the decision and its consequences, not an open question.
- ADR-011 Money/decimal handling — integer minor units for commerce arithmetic, decimal strings at the API boundary (per MASTER §4); never JS floats.
- ADR-012 i18n of error messages and seeder lang files.
- ADR-013 Entity schema colocation (owner decision, 2026-12-07): table/column const objects live in their entity files — no separate `schemas/` directory; per-module `module.ts` holds NAME/DB_PREFIX/ROUTE_PREFIX; DTOs stay separate from entities (API payload shape ≠ persistence shape).
- ADR-014 Response mapping & action naming (owner decision, 2026-12-07): Laravel "Transformers" port to `mappers/` — plain functions + response interfaces (the `RES_*` home; "transformers" would collide with class-transformer); `actions/` naming retained for the 1:1 Laravel→Nest file mapping.

## Exit criteria (all must hold before C starts)

- [ ] Micro-PoC complete and owner can walkthrough every file from memory.
- [ ] One course fully finished.
- [ ] Bridge table committed and reviewed.
- [ ] All 12 ADRs drafted (some may carry "pending review-round decision" flags where they map to open questions).
- [ ] Owner comfortable reading NestJS dependency-injection errors and module graphs.

## Out of scope

Anything in `apps/`, `packages/`, compose files, or the monorepo workspace. No Baxela port code.

## Ported log

(executing owner fills this in at completion: date, deviations, notes for C/D.)
