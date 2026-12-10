// Port of core_regions (ISO 3166-2 subdivisions, seed-maintained, no admin
// CRUD in v1 — platform-tier reference data).
import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../entities/columns';

export const REGION_COLUMNS = {
    TABLE: 'core_regions',
    ...PK_AND_TIMESTAMPS,
    COUNTRY_CODE: 'country_code',
    CODE: 'code',
    NAME: 'name',
} as const;

@Entity(REGION_COLUMNS.TABLE)
@Index('core_regions_country_code_index', ['countryCode'])
@Index('core_regions_code_unique', ['code'], { unique: true })
export class Region extends BaseEntity {
    @Column({ type: 'char', length: 2 })
    declare countryCode: string;

    /** Canonical form 'US-CA'. */
    @Column({ type: 'varchar', length: 10 })
    declare code: string;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    declare createdAt: Date;
    declare updatedAt: Date;
}
