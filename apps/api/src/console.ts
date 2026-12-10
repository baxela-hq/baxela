// Console entry (nest-commander): `pnpm db:seed [--module=Core]`
// DI-free commands only (tsx constraint — see AGENTS.md).
import { CommandFactory } from 'nest-commander';
import { ConsoleModule } from './console/seed.command';

async function main(): Promise<void> {
    await CommandFactory.run(ConsoleModule, ['error', 'warn']);
}

void main();
