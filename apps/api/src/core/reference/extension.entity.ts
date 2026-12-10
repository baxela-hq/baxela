// Port of core_extensions (platform-tier): installed extension slugs and
// their enabled state. Lifecycle admin endpoints → AH; the table is
// reference infrastructure.
import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../entities/base.entity';
import { PK_AND_TIMESTAMPS } from '../entities/columns';

export const EXTENSION_COLUMNS = {
    TABLE: 'core_extensions',
    ...PK_AND_TIMESTAMPS,
    SLUG: 'slug',
    ENABLED: 'enabled',
} as const;

@Entity(EXTENSION_COLUMNS.TABLE)
@Index('core_extensions_enabled_index', ['enabled'])
@Index('core_extensions_slug_unique', ['slug'], { unique: true })
export class Extension extends BaseEntity {
    @Column({ type: 'varchar', length: 255 })
    declare slug: string;

    @Column({ type: 'boolean', default: true })
    declare enabled: boolean;

    declare createdAt: Date;
    declare updatedAt: Date;
}
