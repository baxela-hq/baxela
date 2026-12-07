import { DeleteDateColumn } from 'typeorm';
import { SOFT_DELETE } from './columns';
import { BaseEntity } from './base.entity';

// Soft-delete base — port of SoftDeletes + SoftDeleteTrait constants.
// Deleting sets deleted_at; queries filter via repository soft-delete
// handling (F's tenant repository base composes this with the tenant scope).
export abstract class SoftDeleteEntity extends BaseEntity {
    @DeleteDateColumn({ name: SOFT_DELETE.DELETED_AT, type: 'timestamp', precision: 0, nullable: true })
    deletedAt!: Date | null;
}
