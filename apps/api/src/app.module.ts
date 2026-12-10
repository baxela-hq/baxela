import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { appConfig, databaseConfig } from './config/app.config';
import { env } from './config/env';
import { CoreEventsModule } from './core/events/events.module';
import { CoreGatewaysModule } from './core/gateways/gateways.module';
import { CoreKernelModule } from './core/core-kernel.module';
import { RequestContextMiddleware } from './core/context/request-context.middleware';
import { NormalizeTenantRequestMiddleware } from './core/tenancy/normalize-tenant-request.middleware';
import { SetSecurityHeadersMiddleware } from './core/http/security-headers.middleware';
import { HealthModule } from './health/health.module';
import { ConsoleModule } from './console/seed.command';
import { ContactModule } from './modules/contact/contact.module';
import { TenantModule } from './modules/tenant/tenant.module';
import { AuthModule } from './modules/auth/auth.module';
import { AppController } from './app.controller';

@Module({
    imports: [
        ConfigModule.forRoot({
            isGlobal: true,
            envFilePath: '.env',
            load: [appConfig, databaseConfig],
        }),
        LoggerModule.forRoot({
            pinoHttp: {
                genReqId: (req, res) => {
                    const id = (req as { headers?: Record<string, string> }).headers?.['x-request-id'];
                    const requestId = id && id.length > 0 ? id : crypto.randomUUID();
                    (res as { setHeader: (k: string, v: string) => void }).setHeader('x-request-id', requestId);
                    return requestId;
                },
                redact: {
                    paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
                    censor: '[redacted]',
                },
                level: env.NODE_ENV === 'development' ? 'debug' : 'info',
                transport: env.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
                autoLogging: true,
            },
        }),
        // Note: @nestjs/config v12 returns undefined for get(symbol-KEY);
        // the factories are pure over the zod-validated env, so we call them
        // directly instead of going through ConfigService.
        TypeOrmModule.forRootAsync({
            useFactory: () => databaseConfig(),
        }),
        CoreEventsModule, // @Global: EventEmitter2 wired for domain events
        CoreGatewaysModule, // @Global: GatewayRegistry for cross-module capability resolution
        CoreKernelModule, // Phase F engine room (global): tenancy, queue, idempotency, reference
        HealthModule,
        ConsoleModule, // nest-commander host (db:seed)
        ContactModule, // Phase H pilot module
        TenantModule, // Phase J: tenancy identification + store selection
        AuthModule, // Phase K: auth entities + RBAC runtime
    ],
    controllers: [AppController],
})
export class AppModule implements NestModule {
    // Global middleware order (Stage 1 before routing; then per-route ALS
    // context; security headers wrap every response — S.3):
    //   1. NormalizeTenantRequest — pure transport normalization (§3.1)
    //   2. RequestContext (ALS) — request-scoped store for everything below
    //   3. SetSecurityHeaders — CSP + conditional HSTS
    // Stage 2 (ResolveTenantGuard) is an APP_GUARD: guards run after global
    // middleware, on the matched route, ahead of auth — Laravel's position.
    configure(consumer: MiddlewareConsumer): void {
        consumer
            .apply(NormalizeTenantRequestMiddleware)
            .forRoutes('*')
            .apply(RequestContextMiddleware)
            .forRoutes('*')
            .apply(SetSecurityHeadersMiddleware)
            .forRoutes('*');
    }
}
