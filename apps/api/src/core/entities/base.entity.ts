import { BeforeInsert, BeforeUpdate, Column, PrimaryGeneratedColumn } from 'typeorm';
import { PK_AND_TIMESTAMPS } from './columns';

// Base entity — port of PkAndTimestampsTrait usage. Laravel `timestamps()`
// columns are `timestamp(0) NULL` with NO database default (Eloquent sets the
// values in PHP). @CreateDateColumn would emit `DEFAULT` for the missing DB
// default → NULL, so timestamps are assigned in JS listeners exactly like
// Eloquent (Phase H calibration fix). bigint PKs surface as strings via pg.
export abstract class BaseEntity {
    @PrimaryGeneratedColumn({ type: 'bigint', name: PK_AND_TIMESTAMPS.ID })
    id!: string;

    @Column({ name: PK_AND_TIMESTAMPS.CREATED_AT, type: 'timestamp', precision: 0, nullable: true })
    createdAt!: Date | null;

    @Column({ name: PK_AND_TIMESTAMPS.UPDATED_AT, type: 'timestamp', precision: 0, nullable: true })
    updatedAt!: Date | null;

    @BeforeInsert()
    protected stampCreatedAt(): void {
        const now = new Date();
        if (this.createdAt === null || this.createdAt === undefined) this.createdAt = now;
        if (this.updatedAt === null || this.updatedAt === undefined) this.updatedAt = now;
    }

    @BeforeUpdate()
    protected stampUpdatedAt(): void {
        this.updatedAt = new Date();
    }
}
