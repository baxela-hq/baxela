import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { appConfig, databaseConfig } from './config/app.config';
import { env } from './config/env';
import { CoreEventsModule } from './core/events/events.module';
import { CoreGatewaysModule } from './core/gateways/gateways.module';
import { RequestContextMiddleware } from './core/context/request-context.middleware';
import { HealthModule } from './health/health.module';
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
        HealthModule,
    ],
    controllers: [AppController],
})
export class AppModule implements NestModule {
    // Runs before route handlers, after framework middleware — the ALS store
    // is available to everything below (actions, gateways, event listeners).
    configure(consumer: MiddlewareConsumer): void {
        consumer.apply(RequestContextMiddleware).forRoutes('*');
    }
}
