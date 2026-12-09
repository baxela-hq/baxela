import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ShowStackHealthAction } from './show-stack-health.action';

@Module({
    controllers: [HealthController],
    providers: [ShowStackHealthAction],
})
export class HealthModule {}
