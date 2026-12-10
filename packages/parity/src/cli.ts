#!/usr/bin/env -S tsx
// Parity CLI. Commands mirror the phase contract:
//   parity:check  --module=x   replay committed goldens against Nest
//   parity:record --module=x   capture Laravel into goldens/
//   parity:replay --module=x   alias of check
//   parity:schema [--update]   expanded DDL gate
//   parity:bruno  --module=x   tagged Bruno smoke (goldens stay authoritative)
//   parity:capabilities [--sweep]

import { loadCapabilities, loadSpecs, sweepSkips } from './loader.js';
import { runHarness } from './runner.js';
import { runSchemaGate } from './schema/index.js';
import { runBruno } from './bruno.js';
import { runOpenApiDiff } from './openapi-diff.js';

interface Args {
    command: string;
    module?: string;
    specId?: string;
    update: boolean;
    sweep: boolean;
}

function parseArgs(argv: string[]): Args {
    const command = argv[0] ?? 'check';
    let module: string | undefined;
    let specId: string | undefined;
    let update = false;
    let sweep = false;
    for (let i = 1; i < argv.length; i++) {
        const a = argv[i]!;
        const eq = a.indexOf('=');
        if (a.startsWith('--module=')) module = a.slice('--module='.length);
        else if (a === '--module') module = argv[++i];
        else if (a.startsWith('--spec=')) specId = a.slice('--spec='.length);
        else if (a === '--spec') specId = argv[++i];
        else if (a === '--update') update = true;
        else if (a === '--sweep') sweep = true;
        else if (eq > 0 && a.startsWith('--module')) module = a.slice(eq + 1);
        else if (!a.startsWith('-') && !module) module = a; // tolerate `check core`
    }
    // Env fallback makes `pnpm parity:check --module x` work even if the
    // package manager swallows the flag.
    if (!module && process.env['PARITY_MODULE']) module = process.env['PARITY_MODULE'];
    if (!module && process.env['npm_config_module']) module = process.env['npm_config_module'];
    return { command, module, specId, update, sweep };
}

function printCapabilities(): number {
    const registry = loadCapabilities();
    const specs = loadSpecs();
    const sweeps = sweepSkips(specs);
    process.stdout.write(`parity capabilities — completed phases: ${registry.completedPhases.join(', ')}\n`);
    const total = specs.length;
    const skipped = specs.filter((s) => s.status === 'skipped').length;
    process.stdout.write(`specs: ${total} total, ${total - skipped} runnable, ${skipped} skipped\n`);
    if (Object.keys(sweeps).length === 0) {
        process.stdout.write('no specs waiting on a future phase.\n');
        return 0;
    }
    process.stdout.write('waiting on:\n');
    for (const [phase, ids] of Object.entries(sweeps).sort(([a], [b]) => a.localeCompare(b))) {
        const cap = registry.capabilities[phase] ?? 'unknown capability';
        process.stdout.write(`  ${phase} (${cap}): ${ids.join(', ')}\n`);
    }
    return 0;
}

async function main(): Promise<number> {
    const args = parseArgs(process.argv.slice(2));
    switch (args.command) {
        case 'record':
            return runHarness('record', { module: args.module, specId: args.specId });
        case 'replay':
        case 'check':
            return runHarness('check', { module: args.module, specId: args.specId });
        case 'schema':
            return runSchemaGate({ update: args.update });
        case 'openapi-diff':
            return runOpenApiDiff({ update: args.update });
        case 'bruno':
            if (!args.module) {
                process.stdout.write('parity:bruno requires --module=<name>\n');
                return 1;
            }
            return runBruno(args.module);
        case 'capabilities':
            return printCapabilities();
        case 'help':
        case '--help':
        case '-h':
            process.stdout.write(
                'usage: parity <record|check|replay|schema|openapi-diff|bruno|capabilities> [--module=x] [--spec=id] [--update] [--sweep]\n',
            );
            return 0;
        default:
            process.stdout.write(`unknown command: ${args.command}\n`);
            return 1;
    }
}

main()
    .then((code) => {
        process.exitCode = code;
    })
    .catch((err: unknown) => {
        process.stderr.write(`parity: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
        process.exitCode = 2;
    });