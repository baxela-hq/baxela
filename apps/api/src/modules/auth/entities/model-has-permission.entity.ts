// Port of the spatie model_has_permissions pivot.
import { Entity, PrimaryColumn } from 'typeorm';

export const MODEL_HAS_PERMISSION_COLUMNS = {
    TABLE: 'auth_model_has_permissions',
    PERMISSION_ID: 'permission_id',
    MODEL_TYPE: 'model_type',
    MODEL_ID: 'model_id',
    TENANT_ID: 'tenant_id',
} as const;

@Entity(MODEL_HAS_PERMISSION_COLUMNS.TABLE)
export class ModelHasPermission {
    static platformTier(): boolean {
        return true;
    }

    @PrimaryColumn({ name: MODEL_HAS_PERMISSION_COLUMNS.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @PrimaryColumn({ name: MODEL_HAS_PERMISSION_COLUMNS.PERMISSION_ID, type: 'bigint' })
    declare permissionId: string;

    @PrimaryColumn({ name: MODEL_HAS_PERMISSION_COLUMNS.MODEL_ID, type: 'bigint' })
    declare modelId: string;

    @PrimaryColumn({ name: MODEL_HAS_PERMISSION_COLUMNS.MODEL_TYPE, type: 'varchar', length: 255 })
    declare modelType: string;
}