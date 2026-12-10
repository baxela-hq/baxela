// Port of Modules\Core\Contracts\Gateways\Tenant\TenantGatewayInterface +
// the membership summary shape of TenantGateway::membershipsFor().
// J finalized these as async: the real implementation reads the tenant tables
// (the pre-J DevDefault stand-in was in-memory only).
export interface TenantSnapshotDto {
    id: number;
    slug: string;
    name: string;
    suspended: boolean;
    domains: string[];
}

/** One of the caller's active stores — id/slug/name for tenant selection,
 * verified domains (primary first) so the admin switcher can deep-link the
 * storefront without a second round-trip. */
export interface TenantMembershipSummaryDto {
    id: number;
    slug: string;
    name: string;
    domains: string[];
}

export interface TenantGateway {
    /** Resolve a tenant by one of its verified domains. */
    resolveByDomain(host: string): Promise<TenantSnapshotDto | null>;
    find(id: number): Promise<TenantSnapshotDto | null>;
    findBySlug(slug: string): Promise<TenantSnapshotDto | null>;
    allIds(): Promise<number[]>;
    defaultTenant(): Promise<TenantSnapshotDto | null>;
    isMembershipActive(userId: number, tenantId: number): Promise<boolean>;
    membershipsFor(userId: number): Promise<TenantMembershipSummaryDto[]>;
}
