// Port of Modules\Auth\Models\Role (auth_roles, spatie teams: nullable
// tenant_id = a platform role).
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../../../core/entities/columns';

export const AUTH_ROLE_COLUMNS = {
    TABLE: 'auth_roles',
    ...PK_AND_TIMESTAMPS,
    TENANT_ID: 'tenant_id',
    NAME: 'name',
    GUARD_NAME: 'guard_name',
} as const;

@Entity(AUTH_ROLE_COLUMNS.TABLE)
export class AuthRole extends BaseEntity {
    static platformTier(): boolean {
        return true;
    }

    @Column({ name: AUTH_ROLE_COLUMNS.TENANT_ID, type: 'bigint', nullable: true })
    declare tenantId: number | null;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    @Column({ name: AUTH_ROLE_COLUMNS.GUARD_NAME, type: 'varchar', length: 255 })
    declare guardName: string;
}