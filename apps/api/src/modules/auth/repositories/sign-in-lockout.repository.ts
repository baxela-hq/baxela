// S.4 lockout data layer. State lives in auth_sign_in_lockouts keyed by the
// SHA-256 of the canonical email; the failed-password path and the
// token-issuance boundary serialize against the SAME row lock (SELECT … FOR
// UPDATE) so a lock can never interleave with authorizing a token (D1/D2).
// The per-email cache gate is throughput-only (D1-rev4) and is NOT ported yet
// — the security invariant lives entirely in this row.
import { TenantRepository } from '../../../core/db/tenant.repository';
import { SignInLockout, SIGN_IN_LOCKOUT_COLUMNS } from '../entities/sign-in-lockout.entity';

const T = SIGN_IN_LOCKOUT_COLUMNS.TABLE;
const HASH = SIGN_IN_LOCKOUT_COLUMNS.EMAIL_HASH;

export type LockoutOutcome = 'recorded' | 'cleared' | 'locked_while_in_flight';

export class SignInLockoutRepository extends TenantRepository<SignInLockout> {
    /** D2a bootstrap-first: upsert a zero row (unique constraint arbitrates), then lock it. */
    private async bootstrapForUpdate(q: QueryFn, emailHash: string): Promise<Record<string, unknown>> {
        await q(
            `INSERT INTO ${T} (${HASH}, ${SIGN_IN_LOCKOUT_COLUMNS.FAILED_ATTEMPTS}, created_at, updated_at)
             VALUES ($1, 0, now(), now()) ON CONFLICT (${HASH}) DO NOTHING`,
            [emailHash],
        );
        const rows = (await q(`SELECT * FROM ${T} WHERE ${HASH} = $1 FOR UPDATE`, [emailHash])) as Array<
            Record<string, unknown>
        >;
        const row = rows[0];
        if (row === undefined) throw new Error('sign-in lockout row bootstrap failed');
        return row;
    }

    private lockedNow(row: Record<string, unknown>): boolean {
        const until = row[SIGN_IN_LOCKOUT_COLUMNS.LOCKED_UNTIL] as Date | null;
        return until !== null && new Date(until).getTime() > Date.now();
    }

    /** D2e: zero writes under an active lock. Returns the outcome. */
    async recordFailure(emailHash: string, maxAttempts: number, windowMinutes: number): Promise<LockoutOutcome> {
        return this.manager.transaction(async (m) => {
            const q: QueryFn = (sql, params) => m.query(sql, params ?? []);
            const row = await this.bootstrapForUpdate(q, emailHash);
            if (this.lockedNow(row)) return 'locked_while_in_flight';

            const lastFailedAt = row[SIGN_IN_LOCKOUT_COLUMNS.LAST_FAILED_AT] as Date | null;
            const stale =
                lastFailedAt === null ||
                new Date(lastFailedAt).getTime() < Date.now() - windowMinutes * 60_000;
            const attempts = stale ? 1 : Number(row[SIGN_IN_LOCKOUT_COLUMNS.FAILED_ATTEMPTS]) + 1;

            if (attempts >= maxAttempts) {
                const lockedUntil = new Date(Date.now() + windowMinutes * 60_000);
                await q(
                    `UPDATE ${T} SET ${SIGN_IN_LOCKOUT_COLUMNS.FAILED_ATTEMPTS} = $2,
                       ${SIGN_IN_LOCKOUT_COLUMNS.LAST_FAILED_AT} = now(),
                       ${SIGN_IN_LOCKOUT_COLUMNS.LOCKED_UNTIL} = $3,
                       ${SIGN_IN_LOCKOUT_COLUMNS.LOCKED_AT} = now(), updated_at = now()
                     WHERE ${HASH} = $1`,
                    [emailHash, attempts, lockedUntil],
                );
            } else {
                await q(
                    `UPDATE ${T} SET ${SIGN_IN_LOCKOUT_COLUMNS.FAILED_ATTEMPTS} = $2,
                       ${SIGN_IN_LOCKOUT_COLUMNS.LAST_FAILED_AT} = now(), updated_at = now()
                     WHERE ${HASH} = $1`,
                    [emailHash, attempts],
                );
            }
            return 'recorded';
        });
    }

    /** D2f: clear at password verification; a concurrently-established lock stops the flow (D2h). */
    async clearAttempts(emailHash: string): Promise<LockoutOutcome> {
        return this.manager.transaction(async (m) => {
            const q: QueryFn = (sql, params) => m.query(sql, params ?? []);
            const row = await this.bootstrapForUpdate(q, emailHash);
            if (this.lockedNow(row)) return 'locked_while_in_flight';
            await q(
                `UPDATE ${T} SET ${SIGN_IN_LOCKOUT_COLUMNS.FAILED_ATTEMPTS} = 0,
                   ${SIGN_IN_LOCKOUT_COLUMNS.LAST_FAILED_AT} = NULL, updated_at = now()
                 WHERE ${HASH} = $1`,
                [emailHash],
            );
            return 'cleared';
        });
    }

    /** Attempt-phase pre-check (no lock): is the account actively locked? */
    async isLocked(emailHash: string): Promise<{ locked: boolean; retryAfterSeconds: number }> {
        const row = await this.findOne({ where: { emailHash } as never });
        if (row === null || row.lockedUntil === null) return { locked: false, retryAfterSeconds: 0 };
        const ms = new Date(row.lockedUntil).getTime() - Date.now();
        return ms > 0 ? { locked: true, retryAfterSeconds: Math.ceil(ms / 1000) } : { locked: false, retryAfterSeconds: 0 };
    }
}

type QueryFn = (sql: string, params?: unknown[]) => Promise<unknown>;
