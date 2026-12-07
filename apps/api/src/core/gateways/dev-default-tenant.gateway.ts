// DEV-ONLY default-tenant gateway (NODE_ENV !== production AND
// TENANT_DEV_DEFAULT=1): the stand-in for J's real TenantGateway so
// pre-J phases (H pilot) resolve the dev fallback host like Laravel's
// dev environment does after TenantDatabaseSeeder. Production stays
// fail-closed (503 core.gateway.unimplemented) until J registers the
// real implementation — the S-phase proof runs both states.
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { GatewayRegistry } from './gateway-registry';
import { GATEWAY_TOKENS } from './tokens';
import type { TenantGateway, TenantSnapshotDto } from './interfaces/tenant.gateway';

const DEV_TENANT: TenantSnapshotDto = { id: 1, slug: 'default', name: 'Default', suspended: false, domains: ['localhost'] };

@Injectable()
export class DevDefaultTenantGateway implements TenantGateway, OnModuleInit {
    constructor(private readonly registry: GatewayRegistry) {}

    onModuleInit(): void {
        if (process.env['NODE_ENV'] === 'production' || process.env['TENANT_DEV_DEFAULT'] !== '1') return;
        this.registry.register(GATEWAY_TOKENS.TENANT, 'TenantGateway', this);
    }

    resolveByDomain(host: string): TenantSnapshotDto | null {
        return DEV_TENANT.domains!.includes(host) ? DEV_TENANT : null;
    }

    find(id: number): TenantSnapshotDto | null {
        return id === DEV_TENANT.id ? DEV_TENANT : null;
    }

    findBySlug(slug: string): TenantSnapshotDto | null {
        return slug === DEV_TENANT.slug ? DEV_TENANT : null;
    }

    allIds(): number[] {
        return [DEV_TENANT.id];
    }

    defaultTenant(): TenantSnapshotDto | null {
        return DEV_TENANT;
    }

    isMembershipActive(): boolean {
        return false;
    }

    membershipsFor(): Array<{ id: number; slug: string }> {
        return [];
    }
}
