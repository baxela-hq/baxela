// Port of Schemas\TenantCurrency\TenantCurrencySchema + model. Store-owned.
import { Column, Entity } from 'typeorm';
import { PK_AND_TIMESTAMPS, TENANT_COLUMN } from '../../../core/entities/columns';
import { BaseEntity } from '../../../core/entities/base.entity';

export const TENANT_CURRENCY_COLUMNS = {
    TABLE: 'tenant_currencies',
    ...PK_AND_TIMESTAMPS,
    ...TENANT_COLUMN,
    CURRENCY_ID: 'currency_id',
} as const;

@Entity(TENANT_CURRENCY_COLUMNS.TABLE)
export class TenantCurrency extends BaseEntity {
    @Column({ name: TENANT_CURRENCY_COLUMNS.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @Column({ name: TENANT_CURRENCY_COLUMNS.CURRENCY_ID, type: 'bigint' })
    declare currencyId: number;
}