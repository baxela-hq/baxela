// Port of core_countries (reference data, platform-tier — no tenant_id).
import { Column, Entity } from 'typeorm';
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
export class Country extends BaseEntity {
    @Column({ type: 'char', length: 2, unique: true })
    declare code: string;

    @Column({ type: 'char', length: 3, unique: true })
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
