// Port of personal_access_tokens (Laravel Sanctum stock table + the
// tenant_id addition for machine tokens). Installation-level table: user
// tokens carry tenant_id NULL; machine tokens carry the one store they
// were issued for (immutable after issuance).
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { BaseEntity } from '../entities/base.entity';

export const PERSONAL_ACCESS_TOKEN_COLUMNS = {
    TABLE: 'personal_access_tokens',
    ID: 'id',
    TOKENABLE_TYPE: 'tokenable_type',
    TOKENABLE_ID: 'tokenable_id',
    NAME: 'name',
    TOKEN: 'token',
    ABILITIES: 'abilities',
    LAST_USED_AT: 'last_used_at',
    EXPIRES_AT: 'expires_at',
    TENANT_ID: 'tenant_id',
    CREATED_AT: 'created_at',
    UPDATED_AT: 'updated_at',
} as const;

@Entity(PERSONAL_ACCESS_TOKEN_COLUMNS.TABLE)
// Decorator columns use PROPERTY names (TypeORM maps via naming strategy).
@Index('personal_access_tokens_tokenable_type_tokenable_id_index', ['tokenableType', 'tokenableId'])
@Index('personal_access_tokens_expires_at_index', ['expiresAt'])
// Partial index parity: ON (tenant_id) WHERE tenant_id IS NOT NULL (in the migration).
@Index('personal_access_tokens_token_unique', ['token'], { unique: true })
export class PersonalAccessToken extends BaseEntity {
    @PrimaryColumn({ type: 'bigint' })
    declare id: string; // bigint PK as string; numeric callers cast

    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.TOKENABLE_TYPE, type: 'varchar', length: 255 })
    declare tokenableType: string;

    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.TOKENABLE_ID, type: 'bigint' })
    declare tokenableId: string;

    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.NAME, type: 'text' })
    declare name: string;

    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.TOKEN, type: 'varchar', length: 64 })
    declare token: string; // sha256(plaintext) — never the plaintext

    /** JSON array of ability strings ('orders.read', …); '*' refused for machine tokens. */
    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.ABILITIES, type: 'text', nullable: true })
    declare abilitiesRaw: string | null;

    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.LAST_USED_AT, type: 'timestamp', precision: 0, nullable: true })
    declare lastUsedAt: Date | null;

    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.EXPIRES_AT, type: 'timestamp', precision: 0, nullable: true })
    declare expiresAt: Date | null;

    @Column({ name: PERSONAL_ACCESS_TOKEN_COLUMNS.TENANT_ID, type: 'bigint', nullable: true })
    declare tenantId: number | null;

    get abilities(): string[] {
        try {
            return this.abilitiesRaw ? (JSON.parse(this.abilitiesRaw) as string[]) : [];
        } catch {
            return [];
        }
    }
}
