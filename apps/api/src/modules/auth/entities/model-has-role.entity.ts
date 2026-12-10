// Port of the spatie model_has_roles pivot (composite PK; no id).
import { Entity, PrimaryColumn } from 'typeorm';

export const MODEL_HAS_ROLE_COLUMNS = {
    TABLE: 'auth_model_has_roles',
    ROLE_ID: 'role_id',
    MODEL_TYPE: 'model_type',
    MODEL_ID: 'model_id',
    TENANT_ID: 'tenant_id',
} as const;

@Entity(MODEL_HAS_ROLE_COLUMNS.TABLE)
export class ModelHasRole {
    static platformTier(): boolean {
        return true;
    }

    @PrimaryColumn({ name: MODEL_HAS_ROLE_COLUMNS.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @PrimaryColumn({ name: MODEL_HAS_ROLE_COLUMNS.ROLE_ID, type: 'bigint' })
    declare roleId: string;

    @PrimaryColumn({ name: MODEL_HAS_ROLE_COLUMNS.MODEL_ID, type: 'bigint' })
    declare modelId: string;

    @PrimaryColumn({ name: MODEL_HAS_ROLE_COLUMNS.MODEL_TYPE, type: 'varchar', length: 255 })
    declare modelType: string;
}