// Port of core_languages (reference data, platform-tier).
import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../entities/columns';

export const LANGUAGE_COLUMNS = {
    TABLE: 'core_languages',
    ...PK_AND_TIMESTAMPS,
    LOCALE: 'locale',
    NAME: 'name',
    NATIVE_NAME: 'native_name',
    CODE: 'code',
    CODE3: 'code3',
    IS_RTL: 'is_rtl',
    IS_ACTIVE: 'is_active',
    IS_DEFAULT: 'is_default',
    POSITION: 'position',
    DATE_FORMAT: 'date_format',
    TIME_FORMAT: 'time_format',
} as const;

@Entity(LANGUAGE_COLUMNS.TABLE)
@Index('core_languages_locale_unique', ['locale'], { unique: true })
export class Language extends BaseEntity {
    @Column({ type: 'char', length: 5 })
    declare locale: string;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare nativeName: string | null;

    @Column({ type: 'char', length: 2 })
    declare code: string;

    @Column({ type: 'char', length: 3 })
    declare code3: string;

    @Column({ type: 'boolean', default: false })
    declare isRtl: boolean;

    @Column({ type: 'boolean', default: false })
    declare isActive: boolean;

    @Column({ type: 'boolean', default: false })
    declare isDefault: boolean;

    @Column({ type: 'smallint', unsigned: true, nullable: true })
    declare position: number | null;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare dateFormat: string | null;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare timeFormat: string | null;

    declare createdAt: Date;
    declare updatedAt: Date;
}
