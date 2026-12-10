// Port of core_idempotency_keys (multi-tenancy §6.6) — tenant-owned.
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

export const IDEMPOTENCY_KEY_COLUMNS = {
    TABLE: 'core_idempotency_keys',
    ID: 'id',
    TENANT_ID: 'tenant_id',
    USER_ID: 'user_id',
    PRINCIPAL_KEY: 'principal_key',
    KEY: 'key',
    STATUS: 'status',
    CLAIM_TOKEN: 'claim_token',
    RESPONSE: 'response',
    EXPIRES_AT: 'expires_at',
    COMMITTED_AT: 'committed_at',
    CREATED_AT: 'created_at',
} as const;

export const IDEMPOTENCY_STATUS = {
    PROCESSING: 'processing',
    COMPLETED: 'completed',
} as const;

@Entity(IDEMPOTENCY_KEY_COLUMNS.TABLE)
// Decorator columns use PROPERTY names (TypeORM maps via naming strategy).
@Index('core_idempotency_keys_tenant_id_index', ['tenantId'])
@Index('core_idempotency_keys_tenant_principal_key_unique', ['tenantId', 'principalKey', 'key'], { unique: true })
export class IdempotencyKey {
    @PrimaryColumn({ type: 'bigint' })
    declare id: string;

    @Column({ type: 'bigint' })
    declare tenantId: number;

    @Column({ type: 'bigint', nullable: true })
    declare userId: number | null;

    /** NOT NULL — 'user:{id}' or 'guest:{sha256(X-Cart-Token)}'. */
    @Column({ type: 'varchar', length: 255 })
    declare principalKey: string;

    @Column({ type: 'varchar', length: 255 })
    declare key: string;

    /** Laravel enum ⇒ varchar(255) + named enum-membership CHECK (migration). */
    @Column({ type: 'varchar', length: 255, default: 'processing' })
    declare status: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare claimToken: string | null;

    /** Laravel `json` column (not jsonb) — parity with the oracle DDL. */
    @Column({ type: 'json', nullable: true })
    declare response: Record<string, unknown> | null;

    @Column({ type: 'timestamp', precision: 0, nullable: true })
    declare expiresAt: Date | null;

    @Column({ type: 'timestamp', precision: 0, nullable: true })
    declare committedAt: Date | null;

    @Column({ name: IDEMPOTENCY_KEY_COLUMNS.CREATED_AT, type: 'timestamp', precision: 0 })
    declare createdAt: Date;
}
