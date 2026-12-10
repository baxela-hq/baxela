// nest-commander console host: `db:seed` runs the module seeders in the
// canonical SEED_ORDER (apps/backend AGENTS.md convention — never
// alphabetical; Core reference data precedes Media, Media precedes
// Catalog/Content, Auth precedes Tenant). Only Core exists today; each
// module phase registers its seeder in SEEDERS.
import { Command, CommandRunner } from 'nest-commander';
import { Module } from '@nestjs/common';
// The CLI DataSource (src/data-source.ts) carries entity/migration globs;
// using it directly keeps the command DI-free (tsx-safe: esbuild runners
// emit no decorator metadata).
import cliDataSource from '../data-source';

import { CoreDatabaseSeeder } from '../core/reference/core-database.seeder';
import { AuthDatabaseSeeder } from '../modules/auth/seeders/auth-database.seeder';
import { ContactDatabaseSeeder } from '../modules/contact/seeders/contact-database.seeder';
import { TenantDatabaseSeeder } from '../modules/tenant/seeders/tenant-database.seeder';

/** Canonical order — mirrors `module:seed Core Auth Tenant Media …`. */
export const SEEDERS = [
    { name: 'Core', create: (ds: typeof cliDataSource) => new CoreDatabaseSeeder(ds) },
    { name: 'Auth', create: (ds: typeof cliDataSource) => new AuthDatabaseSeeder(ds) },
    { name: 'Tenant', create: (ds: typeof cliDataSource) => new TenantDatabaseSeeder(ds) },
    { name: 'Contact', create: (ds: typeof cliDataSource) => new ContactDatabaseSeeder(ds) },
    // Media → M; Catalog → N; …
] as const;

@Command({ name: 'db:seed', description: 'Seed reference + demo data in canonical module order' })
export class SeedCommand extends CommandRunner {
    async run(_inputs: string[], options: Record<string, string>): Promise<void> {
        const only = options['module'];
        if (!cliDataSource.isInitialized) await cliDataSource.initialize();
        for (const entry of SEEDERS) {
            if (only && entry.name.toLowerCase() !== only.toLowerCase()) continue;
            process.stdout.write(`seeding ${entry.name}… `);
            await entry.create(cliDataSource).run();
            process.stdout.write('done\n');
        }
        await cliDataSource.destroy();
    }
}

@Module({
    providers: [SeedCommand],
    exports: [SeedCommand],
})
export class ConsoleModule {}
