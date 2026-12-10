// Port of Admin\Tenant\TenantResource (+ nested domains when loaded).
import type { Tenant } from '../entities/tenant.entity';
import type { TenantDomain } from '../entities/tenant-domain.entity';
import { toTenantDomain, type TenantDomainResponse } from './tenant-domain.mapper';

export interface TenantResponse {
    id: string;
    name: string;
    slug: string;
    email: string | null;
    status: string;
    created_at: Date | null;
    updated_at: Date | null;
    domains?: TenantDomainResponse[];
}

export function toTenant(tenant: Tenant): TenantResponse {
    return {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        email: tenant.email,
        status: tenant.status,
        created_at: tenant.createdAt ?? null,
        updated_at: tenant.updatedAt ?? null,
    };
}

export function toTenantWithDomains(tenant: Tenant, domains: TenantDomain[]): TenantResponse {
    return { ...toTenant(tenant), domains: domains.map(toTenantDomain) };
}