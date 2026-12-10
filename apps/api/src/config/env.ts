import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

// Load .env before parsing so module-level `env` sees it regardless of who
// imports first (silent when absent — schema defaults apply).
loadDotenv({ path: '.env' });

// Fail-fast env validation (OQ-3: zod for env; class-validator stays for DTOs).
// Phase F adds: REDIS_*, QUEUE_*, STORAGE_*, MAIL_*, SEARCH_*.

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(8090),
    CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:3000,http://localhost:3001'),
    SENTRY_DSN: z.string().optional(),

    DATABASE_HOST: z.string().default('127.0.0.1'),
    DATABASE_PORT: z.coerce.number().int().positive().default(5433),
    DATABASE_USERNAME: z.string().default('baxela'),
    DATABASE_PASSWORD: z.string().default('password'),
    DATABASE_NAME: z.string().default('baxela_nest'),

    // Phase F: queue (BullMQ/Redis), tenancy knobs, storage roots, retention.
    REDIS_HOST: z.string().default('127.0.0.1'),
    REDIS_PORT: z.coerce.number().int().positive().default(6379),
    QUEUE_REDIS_HOST: z.string().optional(),
    QUEUE_REDIS_PORT: z.coerce.number().int().positive().optional(),
    TRUSTED_PROXIES: z.string().default(''),
    TENANCY_FALLBACK_HOSTS: z.string().default('localhost,127.0.0.1'),
    TENANCY_CENTRAL_HOSTS: z.string().default(''),
    IDEMPOTENCY_TTL_MINUTES: z.coerce.number().int().min(1).default(1),
    FAILED_JOBS_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),
    QUEUE_BACKLOG_THRESHOLD: z.coerce.number().int().min(1).default(100),
    STORAGE_PRIVATE_ROOT: z.string().default('storage/app/private'),
    STORAGE_PUBLIC_ROOT: z.string().default('storage/app/public'),
    STORAGE_TRASH_ROOT: z.string().default('storage/app/trash'),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(processEnv: NodeJS.ProcessEnv): Env {
    const result = envSchema.safeParse(processEnv);
    if (!result.success) {
        const issues = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
        throw new Error(`Invalid environment:\n${issues}`);
    }
    return result.data;
}

export const env: Env = parseEnv(process.env);
