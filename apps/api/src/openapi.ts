// Shared OpenAPI document builder — used by the running app's dev-only
// /docs/api mount (main.ts) and by the DI-free exporter (openapi-export.ts)
// that packages/contracts generates api-types.ts from. Keeping both on one
// builder means the committed types and the live docs can never drift.
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
    const config = new DocumentBuilder()
        .setTitle('Baxela API')
        .setDescription('NestJS port of the Baxela backend — behavioral parity with apps/backend is the contract')
        .setVersion('0.1.0')
        .addBearerAuth()
        .build();
    return SwaggerModule.createDocument(app, config);
}
