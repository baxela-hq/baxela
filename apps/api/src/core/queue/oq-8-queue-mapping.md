# OQ-8: Laravel queue → BullMQ mapping table

Laravel queue semantics (database driver) vs the NestJS port (BullMQ on
Redis), resolved row by row. Sources: Laravel 12 `Illuminate/Queue/`,
`Modules/Core/app/Listeners/QueueTenantLifecycle.php`, compose worker
command (`queue:work --sleep=3 --tries=...`), `config/queue.php`.

| Concern | Laravel (database driver) | NestJS (BullMQ/Redis) | Parity decision |
| ------- | ------------------------- | --------------------- | --------------- |
| Attempts | `--tries` (job class `$tries`) | `attempts` on job opts | Same default (3); per-job overrides in dispatch |
| Backoff | `backoff` prop / `retryAfter` (retry_after table column — minutes granularity on database driver) | `backoff` ms array | Per-job mapped at dispatch; default exponential `[5s, 30s, 2m]` (Laravel DB driver retries on next `queue:work` poll loop when retry_after elapses) |
| `--sleep=3` | IDLE POLLING interval (worker sleeps 3s when queue empty) — **NOT retry backoff** | BullMQ blocks on Redis (no polling) | No mapping needed — semantic is worker idle, which Redis handles natively |
| Delays | `later()` / `delay` (available_at column) | `delay` ms | Direct |
| Timeouts | `--timeout` (SIGALRM, default 60s) | BullMQ `lockDuration` + job `jobTimeout` | Per-job mapped; stalled-job handling replaces SIGALRM |
| Failed-job retention | `failed_jobs` table + `queue:prune-failed --hours=N` (N = `core.queue.failed_jobs.retention_days`·24, default 30d) | BullMQ keeps failed jobs in the finished set — NOT durable across Redis loss | **Port keeps a `failed_jobs` table mirror**: the failed handler writes the same row shape (uuid, connection, queue, payload, exception, failed_at) so Core's failed-job admin APIs (§4.1) read identical data; a scheduled pruner runs daily |
| Job batches | `job_batches` table | BullMQ flows/parent-child | Not used by this codebase today (grep: no Bus::batch) — deferred |
| After-commit dispatch | `AfterCommitJobMiddleware` / `->afterCommit()` | `lifo`/opts — no native tx hook | Port: dispatch helper takes the caller's QueryRunner; if inside `dataSource.transaction`, enqueue happens after commit (manual outbox of the transaction callback) |
| Tenant context | QueueTenantLifecycle (§6.1): payload markers, snapshot stack, runtime swap | `queue-tenant-lifecycle.ts` — identical push/init/pop via WorkerExecutor wrapper; markers `{tenant_id, central_operation}` stamped at dispatch | Behavioral port, verified in both execution models (sync wrapper + real worker) |
| Job identity / duplicate delivery | No idempotency at the queue layer; jobs are at-least-once under the database driver (a worker crash mid-job redelivers after retry_after) | At-least-once (stalled redelivery) | Same guarantee; business-level dedupe stays the §6.6 idempotency contract's job |
| Sync execution (tests/nested) | `SyncDriver` runs inline; JobProcessing/JobAttempted still fire | `withTenantLifecycle()` wrapper runs inline with identical hooks | Nested unwind verified: job-in-job pops in order |
| Queues/connections | `queue` config (database connection, named queues) | Named BullMQ queues on Redis (`QUEUE_*` envs) | Queue names identical to Laravel's named queues |

## compose

`api-worker` service = same image, command `node dist/worker.js`
(concurrency 4). Worker source: `src/worker.ts`.
