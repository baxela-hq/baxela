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
