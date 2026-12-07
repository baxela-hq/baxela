import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

// Phase C scaffold bootstrap — Phase D replaces this with the full
// foundation (helmet, CORS, pino, config, validation pipe, shutdown hooks).
async function bootstrap(): Promise<void> {
    const app = await NestFactory.create(AppModule);
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    // 8090 matches the compose API_DEV_PORT default — host 3000 belongs to
    // the storefront dev container, 3001 to the builder.
    await app.listen(process.env.PORT ?? 8090);
}

void bootstrap();
