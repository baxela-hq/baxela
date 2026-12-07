import { registerAs } from '@nestjs/config';
import { SnakeNamingStrategy } from '../core/db/snake-naming.strategy';
import { env } from './env';

export const appConfig = registerAs('app', () => ({
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    corsOrigins: env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
    sentryDsn: env.SENTRY_DSN,
}));

export const databaseConfig = registerAs('database', () => ({
    type: 'postgres' as const,
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USERNAME,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
    namingStrategy: new SnakeNamingStrategy(),
    // Non-negotiable (OQ-4): explicit migrations only; synchronize is NEVER enabled.
    synchronize: false,
    // Entities register via TypeOrmModule.forFeature in each module
    // (autoLoadEntities) — no runtime globs; data-source.ts owns the globs
    // for the migration/seeding CLI.
    autoLoadEntities: true,
    logging: env.NODE_ENV === 'development',
}));
