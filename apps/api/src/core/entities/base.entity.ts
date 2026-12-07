import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { PK_AND_TIMESTAMPS } from './columns';

// Base entity — port of PkAndTimestampsTrait usage. Laravel `timestamps()`
// columns are `timestamp without time zone` in the PG grammar; the DDL gate
// (Phase G) verifies byte-parity against the real migrations and this type
// gets corrected there if needed. bigint PKs surface as strings via pg.
export abstract class BaseEntity {
    @PrimaryGeneratedColumn({ type: 'bigint', name: PK_AND_TIMESTAMPS.ID })
    id!: string;

    @CreateDateColumn({ name: PK_AND_TIMESTAMPS.CREATED_AT, type: 'timestamp', precision: 0 })
    createdAt!: Date;

    @UpdateDateColumn({ name: PK_AND_TIMESTAMPS.UPDATED_AT, type: 'timestamp', precision: 0 })
    updatedAt!: Date;
}
