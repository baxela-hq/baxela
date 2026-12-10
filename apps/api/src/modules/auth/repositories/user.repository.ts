// Auth RBAC repositories (K). Every auth table is installation-level —
// `platformTier()` makes TenantRepository pass through without a tenant
// predicate/write-stamp, exactly like the tenant metadata tables (J).
import { TenantRepository } from '../../../core/db/tenant.repository';
import { User, USER_COLUMNS } from '../entities/user.entity';

export class AuthUserRepository extends TenantRepository<User> {
    /** Port of AccessGateway::getUserEmailsByIds. */
    async emailsByIds(ids: Array<number | string>): Promise<Record<string, string>> {
        if (ids.length === 0) return {};
        const rows = (await this.query(`SELECT id, email FROM ${USER_COLUMNS.TABLE} WHERE id = ANY($1::bigint[])`, [
            ids.map((id) => String(id)),
        ])) as Array<{ id: string; email: string }>;
        const out: Record<string, string> = {};
        for (const row of rows) out[String(row.id)] = row.email;
        return out;
    }

    /** Port of AccessGateway::getUserIdsByEmails (keyed by stored address). */
    async idsByEmails(emails: string[]): Promise<Record<string, number>> {
        if (emails.length === 0) return {};
        const rows = (await this.query(`SELECT id, email FROM ${USER_COLUMNS.TABLE} WHERE email = ANY($1::varchar[])`, [
            emails,
        ])) as Array<{ id: string; email: string }>;
        const out: Record<string, number> = {};
        for (const row of rows) out[row.email] = Number(row.id);
        return out;
    }

    /** Port of AccessGateway::listUserIds. */
    async allIds(): Promise<number[]> {
        const rows = (await this.query(`SELECT id FROM ${USER_COLUMNS.TABLE}`)) as Array<{ id: string }>;
        return rows.map((row) => Number(row.id));
    }

    /** Case-insensitive identity lookup (AccessGateway::ensureUserByEmail). */
    async idByLowerEmail(email: string): Promise<number | null> {
        const rows = (await this.query(
            `SELECT id FROM ${USER_COLUMNS.TABLE} WHERE LOWER(${USER_COLUMNS.EMAIL}) = $1 LIMIT 1`,
            [email],
        )) as Array<{ id: string }>;
        return rows.length > 0 ? Number(rows[0]!.id) : null;
    }

    /** AccessGateway::ensureUserByEmail — inert account (is_active=false, hashed random password). */
    async insertInert(email: string, passwordHash: string): Promise<number> {
        const saved = await this.save(
            this.create({ email, password: passwordHash, isActive: false } as Partial<User> as User),
        );
        return Number(saved.id);
    }

    /** User::findOrFail precondition — plain existence (no lock). */
    async existsById(userId: number): Promise<boolean> {
        const rows = (await this.query(`SELECT 1 FROM ${USER_COLUMNS.TABLE} WHERE id = $1 LIMIT 1`, [
            userId,
        ])) as unknown[];
        return rows.length > 0;
    }

    /** AccessGateway::lockUser — SELECT … FOR UPDATE (must run inside a transaction). */
    async lockForUpdate(userId: number): Promise<boolean> {
        const rows = (await this.query(`SELECT id FROM ${USER_COLUMNS.TABLE} WHERE id = $1 FOR UPDATE`, [
            userId,
        ])) as Array<{ id: string }>;
        return rows.length > 0;
    }
}
