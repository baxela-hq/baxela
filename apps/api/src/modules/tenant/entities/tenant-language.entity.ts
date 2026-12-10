// Port of Schemas\TenantLanguage\TenantLanguageSchema + model. Store-owned
// (TenantScopedTrait): reads filtered + writes stamped by the tenant context.
import { Column, Entity } from 'typeorm';
import { PK_AND_TIMESTAMPS, TENANT_COLUMN } from '../../../core/entities/columns';
import { BaseEntity } from '../../../core/entities/base.entity';

export const TENANT_LANGUAGE_COLUMNS = {
    TABLE: 'tenant_languages',
    ...PK_AND_TIMESTAMPS,
    ...TENANT_COLUMN,
    LANGUAGE_ID: 'language_id',
} as const;

@Entity(TENANT_LANGUAGE_COLUMNS.TABLE)
export class TenantLanguage extends BaseEntity {
    @Column({ name: TENANT_LANGUAGE_COLUMNS.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @Column({ name: TENANT_LANGUAGE_COLUMNS.LANGUAGE_ID, type: 'bigint' })
    declare languageId: number;
}