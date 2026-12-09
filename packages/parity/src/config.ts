// Harness configuration. Everything is env-driven with dev defaults that
// match the owner's compose stack (Laravel on :8085, Nest on :8090, one
// PostgreSQL publishing both baxela_backend and baxela_nest on :5433).

function str(name: string, fallback: string): string {
    const v = process.env[name];
    return v === undefined || v === '' ? fallback : v;
}

function num(name: string, fallback: number): number {
    const v = process.env[name];
    if (v === undefined || v === '') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}

export interface ActorCredentials {
    email: string;
    password: string;
}

export interface ParityConfig {
    laravelBaseUrl: string;
    nestBaseUrl: string;
    /** Default tenant host used when a spec does not override it. */
    tenantHost: string;
    requestTimeoutMs: number;
    /** Actor credentials per side (real logins land with phase K). */
    actors: {
        superAdmin: ActorCredentials;
        admin: ActorCredentials;
        user: ActorCredentials;
    };
    db: {
        host: string;
        port: number;
        user: string;
        password: string;
        laravelDatabase: string;
        nestDatabase: string;
    };
    /** Nest reseed command; run before replay when PARITY_RESEED=1. */
    nestSeedCommand: string;
    /** Refuse to touch the Laravel DB unless this is explicitly allowed. */
    allowLaravelReseed: boolean;
    /** Path to the Bruno collection root. */
    brunoCollection: string;
}

export const config: ParityConfig = {
    laravelBaseUrl: str('LARAVEL_BASE_URL', 'http://127.0.0.1:8085/api/v1'),
    nestBaseUrl: str('NEST_BASE_URL', 'http://127.0.0.1:8090/api/v1'),
    tenantHost: str('PARITY_TENANT_HOST', 'localhost'),
    requestTimeoutMs: num('PARITY_TIMEOUT_MS', 30000),
    actors: {
        superAdmin: {
            email: str('PARITY_SUPER_ADMIN_EMAIL', 'super-admin@baxela.test'),
            password: str('PARITY_SUPER_ADMIN_PASSWORD', 'password'),
        },
        admin: {
            email: str('PARITY_ADMIN_EMAIL', 'admin@baxela.test'),
            password: str('PARITY_ADMIN_PASSWORD', 'password'),
        },
        user: {
            email: str('PARITY_USER_EMAIL', 'customer@baxela.test'),
            password: str('PARITY_USER_PASSWORD', 'password'),
        },
    },
    db: {
        host: str('PARITY_DB_HOST', '127.0.0.1'),
        port: num('PARITY_DB_PORT', 5433),
        user: str('PARITY_DB_USER', 'baxela'),
        password: str('PARITY_DB_PASSWORD', 'password'),
        laravelDatabase: str('PARITY_LARAVEL_DB', 'baxela_backend'),
        nestDatabase: str('PARITY_NEST_DB', 'baxela_nest'),
    },
    nestSeedCommand: str(
        'PARITY_NEST_SEED_CMD',
        'pnpm --filter api exec tsx ./src/console.ts db:seed',
    ),
    allowLaravelReseed: str('PARITY_ALLOW_LARAVEL_RESEED', '') === '1',
    brunoCollection: str('PARITY_BRUNO_COLLECTION', 'api/bruno'),
};
