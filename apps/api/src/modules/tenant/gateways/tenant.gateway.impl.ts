// Port of Modules\Tenant\Gateways\TenantGateway (Core-facing lookups §2).
// Every method is a deliberate GLOBAL read (identification cannot be
// tenant-scoped). The built-in default tenant resolves outside production
// whenever no real row takes its place (§4.1 "single-store by zero config").
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { In } from 'typeorm';
import { GatewayRegistry } from '../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../core/gateways/tokens';
import type { TenantGateway, TenantSnapshotDto } from '../../../core/gateways/interfaces/tenant.gateway';
import { TENANCY_CONFIG } from '../../../core/tenancy/tenancy.config';
import { TenantTenantRepository } from '../repositories/tenant.repository';
import { TenantDomainRepository } from '../repositories/tenant-domain.repository';
import { TenantMembershipRepository } from '../repositories/tenant-membership.repository';

const BUILT_IN_DEFAULT_ID = 1;

@Injectable()
export class TenantGatewayImpl implements TenantGateway, OnModuleInit {
    constructor(
        private readonly registry: GatewayRegistry,
        private readonly tenants: TenantTenantRepository,
        private readonly domains: TenantDomainRepository,
        private readonly memberships: TenantMembershipRepository,
    ) {}

    onModuleInit(): void {
        this.registry.register(GATEWAY_TOKENS.TENANT, 'TenantGateway', this);
    }

    async resolveByDomain(host: string): Promise<TenantSnapshotDto | null> {
        const domain = await this.domains.findOne({ where: { domain: host, status: 'verified' } });
        return domain === null ? null : this.snapshotOf(Number(domain.tenantId));
    }

    async find(id: number): Promise<TenantSnapshotDto | null> {
        return (await this.snapshotOf(id)) ?? this.builtInDefault(id);
    }

    async findBySlug(slug: string): Promise<TenantSnapshotDto | null> {
        const tenant = await this.tenants.findOne({ where: { slug } });
        return tenant === null ? null : this.snapshotOf(Number(tenant.id));
    }

    async allIds(): Promise<number[]> {
        const rows = await this.tenants.find();
        return rows.map((t) => Number(t.id));
    }

    async defaultTenant(): Promise<TenantSnapshotDto | null> {
        return (await this.findBySlug(TENANCY_CONFIG.fallbackTenant)) ?? this.builtInDefault(BUILT_IN_DEFAULT_ID);
    }

    async isMembershipActive(userId: number, tenantId: number): Promise<boolean> {
        const found = await this.memberships.findOne({ where: { userId, tenantId, status: 'active' } });
        return found !== null;
    }

    async membershipsFor(userId: number): Promise<Array<{ id: number; slug: string }>> {
        const rows = await this.memberships.find({ where: { userId, status: 'active' } });
        const ids = rows.map((m) => Number(m.tenantId));
        if (ids.length === 0) return [];
        const tenants = await this.tenants.find({ where: { id: In(ids.map(String)) } });
        return tenants.map((t) => ({ id: Number(t.id), slug: t.slug }));
    }

    private async snapshotOf(tenantId: number): Promise<TenantSnapshotDto | null> {
        const tenant = await this.tenants.findOne({ where: { id: String(tenantId) } });
        if (tenant === null) return null;
        const domains = await this.domains.find({
            where: { tenantId, status: 'verified' },
            order: { isPrimary: 'DESC' },
        });
        return {
            id: Number(tenant.id),
            slug: tenant.slug,
            name: tenant.name,
            suspended: tenant.status === 'suspended',
            domains: domains.map((d) => d.domain),
        };
    }

    private builtInDefault(id: number): TenantSnapshotDto | null {
        if (process.env['NODE_ENV'] === 'production' || id !== BUILT_IN_DEFAULT_ID) return null;
        return { id: BUILT_IN_DEFAULT_ID, slug: TENANCY_CONFIG.fallbackTenant, name: 'Default', suspended: false, domains: ['localhost'] };
    }
}