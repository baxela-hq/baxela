import 'dotenv/config';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { SnakeNamingStrategy } from './core/db/snake-naming.strategy';

// Standalone DataSource for the TypeORM CLI (migration:run/revert/show).
// Mirrors the app's forRoot configuration exactly — the DDL owner for
// baxela_nest (OQ-9: TypeORM owns it exclusively).
config({ path: '.env' });

const port = Number(process.env.DATABASE_PORT ?? 5433);

export default new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST ?? '127.0.0.1',
    port: Number.isFinite(port) ? port : 5433,
    username: process.env.DATABASE_USERNAME ?? 'baxela',
    password: process.env.DATABASE_PASSWORD ?? 'password',
    database: process.env.DATABASE_NAME ?? 'baxela_nest',
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: false, // never (OQ-4)
    entities: [__dirname + '/**/*.entity{.ts,.js}'],
    migrations: [
        __dirname + '/migrations/*{.ts,.js}',
        // Per-module migrations (MASTER §4: modules/<m>/migrations/) — the CLI
        // must see them too (Phase H calibration).
        __dirname + '/modules/**/migrations/*{.ts,.js}',
    ],
    logging: process.env.NODE_ENV === 'development',
});
