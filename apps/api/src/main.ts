import 'reflect-metadata';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as Sentry from '@sentry/nestjs';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { appConfig } from './config/app.config';
import { AllExceptionsFilter } from './core/errors/all-exceptions.filter';
import { validationExceptionFactory } from './core/errors/validation.factory';

async function bootstrap(): Promise<void> {
    const app = await NestFactory.create(AppModule, { bufferLogs: true });

    const appCfg = appConfig(); // pure factory over the zod-validated env
    const isDev = appCfg.nodeEnv !== 'production';

    // Observability — env-gated (OQ-11): a no-op unless SENTRY_DSN is set.
    if (appCfg.sentryDsn) {
        Sentry.init({ dsn: appCfg.sentryDsn, environment: appCfg.nodeEnv, tracesSampleRate: 0.1 });
    }

    app.useLogger(app.get(Logger));
    // helmet baseline minus the two headers our middleware owns conditionally:
    // CSP (S.3 D2: default-src 'none') and HSTS (only on genuinely secure
    // requests — S.3 D3). Laravel's nginx keeps its own baseline headers.
    app.use(helmet({ contentSecurityPolicy: false, hsts: false }));
    app.enableCors({
        origin: appCfg.corsOrigins,
        credentials: true,
    });

    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.enableShutdownHooks(); // graceful drain: TypeORM pool closes on shutdown signal

    // Global validation (fixed-shape payloads: unknown keys hard-error,
    // mirroring Laravel FormRequests). The exceptionFactory converts
    // class-validator errors into Laravel's {field: [messages]} shape, which
    // AllExceptionsFilter maps to the http.422 envelope with an errors key.
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
            validateCustomDecorators: true,
            // Laravel reports ONE message per rule chain (a missing `required`
            // value never also reports `string`/`max`). stopAtFirstError +
            // Laravel-message decorators reproduce that (Phase H calibration).
            stopAtFirstError: true,
            exceptionFactory: validationExceptionFactory,
        }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());

    // OpenAPI — mirrors Laravel's local-only /docs/api policy: dev-only mount.
    // packages/contracts (Phase I) generates from this document.
    if (isDev) {
        const doc = new DocumentBuilder()
            .setTitle('Baxela API')
            .setDescription('NestJS port of the Baxela backend — behavioral parity with apps/backend is the contract')
            .setVersion('0.1.0')
            .addBearerAuth()
            .build();
        SwaggerModule.setup('docs/api', app, SwaggerModule.createDocument(app, doc));
    }

    await app.listen(appCfg.port);
}

void bootstrap();
