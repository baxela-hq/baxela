// Port of TenantGatewayInterface — TenantSnapshotDto fields finalize in J
// against the tenant tables; the method surface is the contract.
// Port of Modules\Core\Contracts\Gateways\Tenant\DTOs\TenantSnapshotDto:
// tenant identity as it crosses the Core ⇄ Tenant boundary — immutable,
// free of secrets.
export interface TenantSnapshotDto {
    id: number;
    slug: string;
    name: string;
    suspended: boolean;
    domains?: string[];
}

export interface TenantGateway {
    /** Resolve a tenant by one of its verified domains (active or suspended). */
    resolveByDomain(host: string): TenantSnapshotDto | null;
    find(id: number): TenantSnapshotDto | null;
    findBySlug(slug: string): TenantSnapshotDto | null;
    allIds(): number[];
    defaultTenant(): TenantSnapshotDto | null;
    isMembershipActive(userId: number, tenantId: number): boolean;
    membershipsFor(userId: number): Array<{ id: number; slug: string }>;
}
