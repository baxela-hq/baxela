import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';

@Controller('health')
export class HealthController {
    constructor(
        private readonly health: HealthCheckService,
        private readonly db: TypeOrmHealthIndicator,
    ) {}

    // Compose healthcheck target (the api service gains its healthcheck entry
    // once this endpoint lands — it does here).
    @Get()
    @HealthCheck()
    check(): ReturnType<HealthCheckService['check']> {
        return this.health.check([
            // 'postgres' = the default TypeORM connection to baxela_nest.
            () => this.db.pingCheck('postgres'),
        ]);
    }
}
