// Port of Admin\TenantDomain\TenantDomainResource (field order preserved).
import type { TenantDomain } from '../entities/tenant-domain.entity';

export interface TenantDomainResponse {
    id: string;
    tenant_id: string;
    domain: string;
    status: string;
    is_primary: boolean;
    verified_at: Date | null;
    verification_method: string | null;
    verification_expires_at: Date | null;
    released_at: Date | null;
    cooling_off_until: Date | null;
}

export function toTenantDomain(domain: TenantDomain): TenantDomainResponse {
    return {
        id: domain.id,
        tenant_id: String(domain.tenantId),
        domain: domain.domain,
        status: domain.status,
        is_primary: domain.isPrimary,
        verified_at: domain.verifiedAt ?? null,
        verification_method: domain.verificationMethod ?? null,
        verification_expires_at: domain.verificationExpiresAt ?? null,
        released_at: domain.releasedAt ?? null,
        cooling_off_until: domain.coolingOffUntil ?? null,
    };
}