// Port of Modules\Auth\Models\SocialAccount queries (auth_social_accounts).
import { TenantRepository } from '../../../core/db/tenant.repository';
import { SocialAccount, SOCIAL_ACCOUNT_COLUMNS } from '../entities/social-account.entity';
import type { Tx } from '../support/tx';

const T = SOCIAL_ACCOUNT_COLUMNS.TABLE;
const COLUMNS = `${SOCIAL_ACCOUNT_COLUMNS.ID}, ${SOCIAL_ACCOUNT_COLUMNS.USER_ID}, ${SOCIAL_ACCOUNT_COLUMNS.PROVIDER}, ${SOCIAL_ACCOUNT_COLUMNS.PROVIDER_USER_ID}`;

export interface SocialRow {
    id: number;
    userId: number;
    provider: string;
    providerUserId: string;
}

export class SocialAccountRepository extends TenantRepository<SocialAccount> {
    async findByProviderSub(provider: string, sub: string): Promise<SocialRow | null> {
        const rows = (await this.query(
            `SELECT ${COLUMNS} FROM ${T} WHERE provider = $1 AND provider_user_id = $2 LIMIT 1`,
            [provider, sub],
        )) as Array<Record<string, unknown>>;
        return rows.length > 0 ? this.map(rows[0]!) : null;
    }

    async createTx(m: Tx, userId: number, provider: string, sub: string): Promise<number> {
        const rows = (await m.query(
            `INSERT INTO ${T} (user_id, provider, provider_user_id, created_at, updated_at)
             VALUES ($1, $2, $3, now(), now()) RETURNING id`,
            [userId, provider, sub],
        )) as Array<{ id: string }>;
        return Number(rows[0]!.id);
    }

    private map(row: Record<string, unknown>): SocialRow {
        return {
            id: Number(row['id']),
            userId: Number(row['user_id']),
            provider: String(row['provider']),
            providerUserId: String(row['provider_user_id']),
        };
    }
}
