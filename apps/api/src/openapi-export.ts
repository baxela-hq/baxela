// OpenAPI exporter — boots the Nest app in a scratch process (no HTTP listen),
// writes the swagger document to the path in argv[2], and exits. Run from
// compiled output (tsc emits decorator metadata; tsx would not):
//   pnpm --filter api build && node dist/openapi-export.js <out.json>
// packages/contracts wraps this; it is the codegen input.
import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { writeFileSync } from 'node:fs';
import { AppModule } from './app.module';
import { buildOpenApiDocument } from './openapi';

async function main(): Promise<void> {
    const out = process.argv[2];
    if (!out) {
        throw new Error('usage: node dist/openapi-export.js <out.json>');
    }
    const app = await NestFactory.create(AppModule, { logger: false });
    // Mirror main.ts routing so exported paths match the served API exactly.
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

    const document = buildOpenApiDocument(app);
    writeFileSync(out, `${JSON.stringify(document, null, 2)}\n`, 'utf8');

    await app.close();
}

void main();
