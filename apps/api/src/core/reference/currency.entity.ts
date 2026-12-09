// Port of core_currencies (reference data, platform-tier). exchange_rate
// is decimal(16,8) — string at the boundary, never a JS float (money rule).
import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../entities/columns';

export const CURRENCY_COLUMNS = {
    TABLE: 'core_currencies',
    ...PK_AND_TIMESTAMPS,
    CODE: 'code',
    NAME: 'name',
    NATIVE_NAME: 'native_name',
    DECIMAL_PLACES: 'decimal_places',
    SYMBOL: 'symbol',
    IS_DEFAULT: 'is_default',
    IS_SYMBOL_RIGHT: 'is_symbol_right',
    EXCHANGE_RATE: 'exchange_rate',
    IS_ACTIVE: 'is_active',
} as const;

@Entity(CURRENCY_COLUMNS.TABLE)
@Index('core_currencies_code_unique', ['code'], { unique: true })
export class Currency extends BaseEntity {
    @Column({ type: 'char', length: 3 })
    declare code: string;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare nativeName: string | null;

    @Column({ type: 'smallint', unsigned: true, default: 2 })
    declare decimalPlaces: number;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare symbol: string | null;

    @Column({ type: 'boolean', default: false })
    declare isDefault: boolean;

    @Column({ type: 'boolean', default: false })
    declare isSymbolRight: boolean;

    /** decimal(16,8) as string; default 1.00000000. */
    @Column({ type: 'decimal', precision: 16, scale: 8, default: '1.00000000' })
    declare exchangeRate: string;

    @Column({ type: 'boolean', default: true })
    declare isActive: boolean;

    declare createdAt: Date;
    declare updatedAt: Date;
}

// Partial unique index (one default currency) is created in the migration:
// ON (is_default) WHERE is_default.
export const CURRENCY_ONE_DEFAULT_INDEX = 'core_currencies_one_default_unique';
