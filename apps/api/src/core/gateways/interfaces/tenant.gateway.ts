// Port of Modules\Core\Contracts\Gateways\Tenant\TenantGatewayInterface.
// J finalized these as async: the real implementation reads the tenant tables
// (the pre-J DevDefault stand-in was in-memory only).
export interface TenantSnapshotDto {
    id: number;
    slug: string;
    name: string;
    suspended: boolean;
    domains?: string[];
}

export interface TenantGateway {
    /** Resolve a tenant by one of its verified domains. */
    resolveByDomain(host: string): Promise<TenantSnapshotDto | null>;
    find(id: number): Promise<TenantSnapshotDto | null>;
    findBySlug(slug: string): Promise<TenantSnapshotDto | null>;
    allIds(): Promise<number[]>;
    defaultTenant(): Promise<TenantSnapshotDto | null>;
    isMembershipActive(userId: number, tenantId: number): Promise<boolean>;
    membershipsFor(userId: number): Promise<Array<{ id: number; slug: string }>>;
}