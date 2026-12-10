// Port of Schemas\Tenant\TenantSchema + model. Installation-level metadata
// (not tenant-scoped — the tenants table is what the scope filters BY);
// platformTier() lets the TenantRepository read it in MODE_INACTIVE for
// identification (§3.1).
import { Column, Entity } from 'typeorm';
import { PK_AND_TIMESTAMPS, SOFT_DELETE } from '../../../core/entities/columns';
import { SoftDeleteEntity } from '../../../core/entities/soft-delete.entity';

export const TENANT_COLUMNS = {
    TABLE: 'tenant_tenants',
    ...PK_AND_TIMESTAMPS,
    ...SOFT_DELETE,
    NAME: 'name',
    SLUG: 'slug',
    EMAIL: 'email',
    STATUS: 'status',
} as const;

@Entity(TENANT_COLUMNS.TABLE)
export class Tenant extends SoftDeleteEntity {
    static platformTier(): boolean {
        return true;
    }

    /** Type-only: satisfies TenantRepository's TenantScopedEntity (the tenants
     * table has no tenant_id column — this never becomes a column). */
    declare tenantId?: number | null;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    @Column({ type: 'varchar', length: 255 })
    declare slug: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare email: string | null;

    @Column({ type: 'varchar', length: 20, default: 'active' })
    declare status: string;
}