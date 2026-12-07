// Port of TenantGatewayInterface — TenantSnapshotDto fields finalize in J
// against the tenant tables; the method surface is the contract.
export interface TenantSnapshotDto {
    id: number;
    slug: string;
    status: string;
    name: string;
}

export interface TenantGateway {
    /** Resolve an active-or-suspended tenant by one of its verified domains. */
    resolveByDomain(host: string): TenantSnapshotDto | null;
    find(id: number): TenantSnapshotDto | null;
    findBySlug(slug: string): TenantSnapshotDto | null;
    allIds(): number[];
    defaultTenant(): TenantSnapshotDto | null;
    isMembershipActive(userId: number, tenantId: number): boolean;
    membershipsFor(userId: number): Array<{ tenantId: number; role?: string }>;
}
