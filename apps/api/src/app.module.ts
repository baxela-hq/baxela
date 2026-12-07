import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LoggerModule } from 'nestjs-pino';
import { appConfig, databaseConfig } from './config/app.config';
import { env } from './config/env';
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
        HealthModule,
    ],
    controllers: [AppController],
})
export class AppModule {}
