// Port of Modules\Tenant\Schemas\Module (ADR-013: module metadata at root).
export const TENANT_MODULE = {
    NAME: 'Tenant',
    NAME_LOWER: 'tenant',
    DB_PREFIX: 'tenant_',
    ROUTE_PREFIX: 'tenant',
} as const;

export const TENANT_STATUS = {
    ACTIVE: 'active',
    SUSPENDED: 'suspended',
} as const;

export const TENANT_DOMAIN_STATUS = {
    PENDING: 'pending',
    VERIFIED: 'verified',
    RELEASED: 'released',
} as const;

export const MEMBERSHIP_STATUS = {
    ACTIVE: 'active',
    INVITED: 'invited',
    SUSPENDED: 'suspended',
} as const;