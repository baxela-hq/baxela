// gen — regenerate src/generated/api-types.ts from the live NestJS swagger
// export. The only way the generated file changes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { GENERATED_FILE, generate } from './pipeline';

const { content, hash, generator } = await generate();
mkdirSync(dirname(GENERATED_FILE), { recursive: true });
writeFileSync(GENERATED_FILE, content, 'utf8');
process.stdout.write(
    `contracts: wrote ${GENERATED_FILE}\n  swagger sha256 ${hash.slice(0, 16)}…  openapi-typescript@${generator}\n`,
);
