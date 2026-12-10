// check — the drift alarm. Regenerates into memory and fails if the committed
// src/generated/api-types.ts differs. Wired into turbo's build chain so an API
// change that did not regenerate the contracts fails the build.
import { existsSync, readFileSync } from 'node:fs';
import { GENERATED_FILE, generate } from './pipeline';

const { content, hash } = await generate();
const current = existsSync(GENERATED_FILE) ? readFileSync(GENERATED_FILE, 'utf8') : '';

if (current === content) {
    process.stdout.write(`contracts: up to date (swagger sha256 ${hash.slice(0, 16)}…)\n`);
    process.exit(0);
}

process.stderr.write(
    'contracts: DRIFT — src/generated/api-types.ts is stale relative to the API.\n' +
        '  The swagger export changed since the committed types were generated.\n' +
        '  Fix: pnpm --filter @baxela/contracts gen  (then commit it with the API change).\n',
);
process.exit(1);
