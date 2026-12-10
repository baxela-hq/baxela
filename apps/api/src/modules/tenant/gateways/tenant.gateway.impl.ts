// Port of Modules\Tenant\Gateways\TenantGateway (Core-facing lookups §2).
// Every method is a deliberate GLOBAL read (identification cannot be
// tenant-scoped). The built-in default tenant resolves outside production
// whenever no real row takes its place (§4.1 "single-store by zero config").
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { In } from 'typeorm';
import { GatewayRegistry } from '../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../core/gateways/tokens';
import type {
    TenantGateway,
    TenantMembershipSummaryDto,
    TenantSnapshotDto,
} from '../../../core/gateways/interfaces/tenant.gateway';
import { TENANCY_CONFIG } from '../../../core/tenancy/tenancy.config';
import { TenantTenantRepository } from '../repositories/tenant.repository';
import { TenantDomainRepository } from '../repositories/tenant-domain.repository';
import { TenantMembershipRepository } from '../repositories/tenant-membership.repository';
import { Tenant } from '../entities/tenant.entity';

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
        const domain = await this.read(() =>
            this.domains.findOne({ where: { domain: host, status: 'verified' } }),
        );
        return domain === null ? null : this.snapshotOf(Number(domain.tenantId));
    }

    async find(id: number): Promise<TenantSnapshotDto | null> {
        const tenant = await this.read(() => this.tenants.findOne({ where: { id: String(id) } }));
        return (await this.snapshotOfRow(tenant)) ?? this.builtInDefault(id);
    }

    async findBySlug(slug: string): Promise<TenantSnapshotDto | null> {
        const tenant = await this.read(() => this.tenants.findOne({ where: { slug } }));
        return this.snapshotOfRow(tenant);
    }

    async allIds(): Promise<number[]> {
        const rows = await this.read(() => this.tenants.find());
        return (rows ?? []).map((t) => Number(t.id));
    }

    async defaultTenant(): Promise<TenantSnapshotDto | null> {
        return (await this.findBySlug(TENANCY_CONFIG.fallbackTenant)) ?? this.builtInDefault(BUILT_IN_DEFAULT_ID);
    }

    async isMembershipActive(userId: number, tenantId: number): Promise<boolean> {
        const found = await this.read(() =>
            this.memberships.findOne({ where: { userId, tenantId, status: 'active' } }),
        );
        return found !== null;
    }

    /** The caller's active memberships with each store's verified domains
     * (primary first) — the admin switcher's data (Laravel membershipsFor). */
    async membershipsFor(userId: number): Promise<TenantMembershipSummaryDto[]> {
        return (await this.read(async () => {
            const rows = await this.memberships.find({ where: { userId, status: 'active' } });
            const ids = rows.map((m) => Number(m.tenantId));
            if (ids.length === 0) return [];
            const tenants = await this.tenants.find({ where: { id: In(ids.map(String)) } });
            const domains = await this.domains.find({
                where: { tenantId: In(tenants.map((t) => Number(t.id))), status: 'verified' },
                order: { isPrimary: 'DESC' },
            });
            return tenants.map((t) => ({
                id: Number(t.id),
                slug: t.slug,
                name: t.name,
                domains: domains.filter((d) => Number(d.tenantId) === Number(t.id)).map((d) => d.domain),
            }));
        })) ?? [];
    }

    /**
     * One read against the tenancy tables (Laravel TenantGateway::read()).
     * Outside production, a missing tenancy table answers "no rows" instead
     * of a 500: an environment whose migrations never ran serves the built-in
     * default the same way it would serve an empty schema. Nothing else is
     * forgiven — every other error, and everything in production, is raised.
     */
    private async read<T>(read: () => Promise<T>): Promise<T | null> {
        try {
            return await read();
        } catch (e) {
            if (process.env['NODE_ENV'] === 'production' || !missingTable(e)) throw e;
            return null;
        }
    }

    private async snapshotOf(tenantId: number): Promise<TenantSnapshotDto | null> {
        return this.snapshotOfRow(await this.tenants.findOne({ where: { id: String(tenantId) } }));
    }

    private async snapshotOfRow(tenant: Tenant | null): Promise<TenantSnapshotDto | null> {
        if (tenant === null) return null;
        // Primary first: branding resolves the storefront URL from the
        // snapshot, and a multi-domain store must pick its canonical host.
        const domains = await this.domains.find({
            where: { tenantId: Number(tenant.id), status: 'verified' },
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
        // Laravel's built-in snapshot carries no domains (DTO default []).
        return {
            id: BUILT_IN_DEFAULT_ID,
            slug: TENANCY_CONFIG.fallbackTenant,
            name: 'Default',
            suspended: false,
            domains: [],
        };
    }
}

/** PostgreSQL 42P01 (undefined_table), MySQL 42S02, SQLite "no such table:". */
function missingTable(e: unknown): boolean {
    const code = (e as { code?: unknown }).code;
    if (code === '42P01' || code === '42S02') return true;
    return e instanceof Error && e.message.includes('no such table:');
}
