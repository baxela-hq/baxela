// Auth RBAC repositories (K). Every auth table is installation-level —
// `platformTier()` makes TenantRepository pass through without a tenant
// predicate/write-stamp, exactly like the tenant metadata tables (J).
import { TenantRepository } from '../../../core/db/tenant.repository';
import { User, USER_COLUMNS } from '../entities/user.entity';

/** The sign-in credential projection (snake_case: raw query rows). */
export interface AuthUserRow {
    id: string;
    email: string;
    password: string;
    email_verified_at: Date | null;
    is_active: boolean;
    comment: string | null;
    two_factor_confirmed_at: Date | null;
}

/** The admin user projection (Admin\User\UserResource fields). */
export interface AdminUserRow {
    id: string;
    email: string;
    email_verified_at: Date | null;
    is_active: boolean;
    comment: string | null;
    created_at: Date | null;
    updated_at: Date | null;
}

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

    /** Full admin projection (Admin\User\UserResource fields). */
    async findFullById(userId: number): Promise<AdminUserRow | null> {
        const rows = (await this.query(
            `SELECT id, email, email_verified_at, is_active, comment, created_at, updated_at
             FROM ${USER_COLUMNS.TABLE} WHERE id = $1`,
            [userId],
        )) as Array<Record<string, unknown>>;
        return rows.length > 0 ? (rows[0] as unknown as AdminUserRow) : null;
    }

    /** CreateUserAction::create — full row back (is_active + verified stamp per its rule). */
    async insertAdminUser(params: {
        email: string;
        passwordHash: string;
        isActive: boolean;
        comment: string | null;
        verifiedNow: boolean;
    }): Promise<number> {
        const rows = (await this.query(
            `INSERT INTO ${USER_COLUMNS.TABLE} (email, password, is_active, comment, email_verified_at, created_at, updated_at)
             VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN now() ELSE NULL END, now(), now()) RETURNING id`,
            [params.email, params.passwordHash, params.isActive, params.comment, params.verifiedNow],
        )) as Array<{ id: string }>;
        return Number(rows[0]!.id);
    }

    /** UpdateUserAction::update (password only when provided). */
    async updateAdminUser(
        userId: number,
        patch: { email: string; isActive: boolean; comment: string | null; passwordHash?: string; stampVerified: boolean },
    ): Promise<void> {
        const sets = [`email = $2`, `is_active = $3`, `comment = $4`, `updated_at = now()`];
        const values: unknown[] = [userId, patch.email, patch.isActive, patch.comment];
        if (patch.passwordHash !== undefined) {
            values.push(patch.passwordHash);
            sets.push(`password = $${values.length}`);
        }
        if (patch.stampVerified) sets.push(`email_verified_at = now()`);
        await this.query(`UPDATE ${USER_COLUMNS.TABLE} SET ${sets.join(', ')} WHERE id = $1`, values);
    }

    /** Case-insensitive uniqueness (UserRequest's LOWER() rule), ignoring self. */
    async emailTakenByOther(email: string, ignoreId: number | null): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM ${USER_COLUMNS.TABLE}
             WHERE LOWER(${USER_COLUMNS.EMAIL}) = $1 AND ($2::bigint IS NULL OR id <> $2) LIMIT 1`,
            [email.trim().toLowerCase(), ignoreId],
        )) as unknown[];
        return rows.length > 0;
    }

    /** Stats: customers = users with NO role in the active team (whereDoesntHave). */
    async customerCounts(tenantId: number): Promise<{ total: number; thisMonth: number; lastMonth: number }> {
        const rows = (await this.query(
            `SELECT
               (SELECT count(*) FROM ${USER_COLUMNS.TABLE} u
                WHERE NOT EXISTS (SELECT 1 FROM auth_model_has_roles mhr WHERE mhr.model_id = u.id AND mhr.model_type = $2 AND mhr.tenant_id = $1))::int AS total,
               (SELECT count(*) FROM ${USER_COLUMNS.TABLE} u
                WHERE u.created_at >= date_trunc('month', now())
                  AND NOT EXISTS (SELECT 1 FROM auth_model_has_roles mhr WHERE mhr.model_id = u.id AND mhr.model_type = $2 AND mhr.tenant_id = $1))::int AS this_month,
               (SELECT count(*) FROM ${USER_COLUMNS.TABLE} u
                WHERE u.created_at >= date_trunc('month', now()) - interval '1 month'
                  AND u.created_at < date_trunc('month', now())
                  AND NOT EXISTS (SELECT 1 FROM auth_model_has_roles mhr WHERE mhr.model_id = u.id AND mhr.model_type = $2 AND mhr.tenant_id = $1))::int AS last_month`,
            [tenantId, 'Modules\\Auth\\Models\\User'],
        )) as Array<{ total: number; this_month: number; last_month: number }>;
        const row = rows[0]!;
        return { total: row.total, thisMonth: row.this_month, lastMonth: row.last_month };
    }

    /** GoogleSignInAction::createGoogleUser — active+verified or inactive+unverified. */
    async createGoogleUser(email: string, passwordHash: string, active: boolean, manager?: { query(sql: string, params?: unknown[]): Promise<unknown> }): Promise<number> {
        const sql = `INSERT INTO ${USER_COLUMNS.TABLE} (email, password, email_verified_at, is_active, created_at, updated_at)
                     VALUES ($1, $2, CASE WHEN $3 THEN now() ELSE NULL END, $3, now(), now()) RETURNING id`;
        const rows = (await (manager ? manager.query(sql, [email, passwordHash, active]) : this.query(sql, [email, passwordHash, active]))) as Array<{
            id: string;
        }>;
        return Number(rows[0]!.id);
    }

    /**
     * Administrative predicate (google-sign-in.md invariant 4): any role or
     * direct permission, guard-agnostic. Customers hold none.
     */
    async hasAnyRoleOrPermission(userId: number): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM auth_model_has_roles WHERE model_id = $1 AND model_type = $2
             UNION ALL
             SELECT 1 FROM auth_model_has_permissions WHERE model_id = $1 AND model_type = $2
             LIMIT 1`,
            [userId, 'Modules\\Auth\\Models\\User'],
        )) as unknown[];
        return rows.length > 0;
    }

    /** The credential fields sign-in needs (id/email/password/verified/active/2FA). */
    async findAuthByEmail(email: string): Promise<AuthUserRow | null> {
        const rows = (await this.query(
            `SELECT id, email, password, email_verified_at, is_active, comment, two_factor_confirmed_at
             FROM ${USER_COLUMNS.TABLE} WHERE ${USER_COLUMNS.EMAIL} = $1 LIMIT 1`,
            [email],
        )) as Array<Record<string, unknown>>;
        return rows.length > 0 ? (rows[0] as unknown as AuthUserRow) : null;
    }

    /** The same projection by id (me endpoints). */
    async findAuthById(userId: number): Promise<AuthUserRow | null> {
        const rows = (await this.query(
            `SELECT id, email, password, email_verified_at, is_active, comment, two_factor_confirmed_at
             FROM ${USER_COLUMNS.TABLE} WHERE id = $1 LIMIT 1`,
            [userId],
        )) as Array<Record<string, unknown>>;
        return rows.length > 0 ? (rows[0] as unknown as AuthUserRow) : null;
    }

    /** An active user (machine-token owner liveness check — EnsureMachineToken). */
    async isActiveById(userId: number): Promise<boolean> {
        const rows = (await this.query(
            `SELECT 1 FROM ${USER_COLUMNS.TABLE} WHERE id = $1 AND ${USER_COLUMNS.IS_ACTIVE} = true LIMIT 1`,
            [userId],
        )) as unknown[];
        return rows.length > 0;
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
