# Phase D — NestJS app foundation

Written against MASTER v0.3 · Track: Foundation · **Executor: owner (AI = reviewer/explainer)** · Depends on: C · Parallel with: —

## Goal

Hand-build the real application skeleton inside `apps/api`: bootstrap, config, Postgres connection, logging, global validation, swagger, health endpoint, graceful shutdown, request-id, env-gated Sentry wiring. This is the last user-led phase; from E on, agents execute. The exit bar is deliberately personal: the owner must be able to whiteboard every file.

## Steps (owner writes everything)

1. **Bootstrap `main.ts`:** `NestFactory.create` with pino logger, `helmet`, CORS (dev origins: admin + storefront dev ports), `enableShutdownHooks`, global prefix `api`, URI versioning `v1` (routes end up as `/api/v1/...` exactly like Laravel), listen port from env. **Sentry (OQ-11, round 1):** wire env-gated `@sentry/nestjs` here (no-op unless `SENTRY_DSN` is set) so every later phase benefits; E connects the error filter to it.
2. **Config:** `@nestjs/config` with a typed `AppConfig` namespace per group (`app`, `database`, later `redis`, `queue`, `storage`, `mail`, `search`). Env validation per OQ-3 outcome (default zod schema; fail-fast at boot with a readable error listing every missing var). `.env.example` for `apps/api` mirroring compose vars.
3. **TypeORM:** `@nestjs/typeorm` `forRootAsync` from config — Postgres to `baxela_nest`, `SnakeNamingStrategy`, `synchronize: false` **always**, `migrations` glob registered, entities glob registered (empty at first), pooling settings recorded. Create one throwaway entity + migration (`hello` table) run against `baxela_nest`, then delete both — the exercise is the point (learn: generate, write by hand, run, revert).
4. **Logging:** `nestjs-pino` with request-id (from `x-request-id` or generated), redaction of `authorization`/tokens, pretty transport in dev only.
5. **Validation pipe (global):** `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`, `validateCustomDecorators`. Note for all later phases: DTO unknown keys must hard-error — matches Laravel's FormRequest behavior; parity harness will rely on it.
6. **Swagger:** `@nestjs/swagger` DocumentBuilder: title/version/description, bearer-auth security scheme, OpenAPI tag per module (convention: module name lowercase), swagger UI mounted at a dev-only path (mirroring Laravel's local-only `/docs/api` policy — guard by env). Establish the response-decorator conventions doc section in `apps/api/AGENTS.md` (every controller method gets `@ApiOperation`, `@ApiOkResponse`/`@ApiErrorResponses` with mapped envelope types — this feeds the contracts package in I).
7. **Health:** `@nestjs/terminus` `GET /api/v1/health` checking Postgres (`baxela_nest`) — compose healthcheck target.
8. **Error-envelope placeholder:** a minimal `core/errors` with `BaseException` skeleton + global filter returning `{…}` — the exact Laravel shape gets extracted in E; here it only needs to exist so D's app compiles the pattern.
9. **Graceful shutdown:** shutdown hooks closing TypeORM pool; enable exit signals in compose (`stop_grace_period`).
10. **Scripts:** `apps/api/package.json` — `dev` (watch), `build`, `start:prod`, `migration:run/revert/show`, `typecheck`, `lint`. Wire into turbo tasks (C declared them).
11. Update `apps/api/AGENTS.md` with everything established above (env var table, commands, conventions).
12. Commits: `build(api): bootstrap, config, typeorm, logging`, `feat(api): health endpoint + swagger + shutdown` (scope per OQ-1 outcome).

## Verification

- `pnpm --filter api dev` boots clean with all env validation passing; killing it drains gracefully (log line proves shutdown hooks).
- `GET /api/v1/health` returns healthy JSON from inside the compose network and from the host port.
- Swagger UI renders the health route with bearer scheme; a `curl` with an unknown JSON key on any (temp dummy) DTO 400s with `forbidNonWhitelisted` behavior.
- `pnpm -r build && pnpm -r typecheck && pnpm -r lint` green.
- **Exit interview (the real gate):** owner whiteboards `main.ts` → `app.module` → config → TypeORM wiring, unprompted, correctly. AI asks follow-ups (why synchronize:false, why fail-fast env, why whitelist).

## Acceptance criteria

- [ ] All verification bullets pass.
- [ ] Exit interview passed (this gates agent execution starting at E).
- [ ] `apps/api/AGENTS.md` updated; `.env.example` complete.
- [ ] No throwaway artifacts left in the tree.

## Out of scope

Core kernel port (E/F), parity tooling (G), any module.

## Ported log

(executing owner fills this in.)
