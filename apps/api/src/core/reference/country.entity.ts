// Port of core_countries (reference data, platform-tier — no tenant_id).
import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../entities/columns';

export const COUNTRY_COLUMNS = {
    TABLE: 'core_countries',
    ...PK_AND_TIMESTAMPS,
    CODE: 'code',
    CODE3: 'code3',
    NAME: 'name',
    NATIVE_NAME: 'native_name',
    EMOJI: 'emoji',
    PHONE_CODE: 'phone_code',
} as const;

@Entity(COUNTRY_COLUMNS.TABLE)
@Index('core_countries_code_unique', ['code'], { unique: true })
@Index('core_countries_code3_unique', ['code3'], { unique: true })
export class Country extends BaseEntity {
    @Column({ type: 'char', length: 2 })
    declare code: string;

    @Column({ type: 'char', length: 3 })
    declare code3: string;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare nativeName: string | null;

    @Column({ type: 'varchar', length: 10, nullable: true })
    declare emoji: string | null;

    @Column({ type: 'varchar', length: 5, nullable: true })
    declare phoneCode: string | null;

    declare createdAt: Date;
    declare updatedAt: Date;
}
