// Port of Modules\Auth\Models\OtpCode queries (AbstractAction's OTP members).
// Codes are stored BCRYPT-HASHED (the `hashed` cast) — a DB leak exposes no
// usable code; verification is Hash::check against the latest active row.
import { TenantRepository } from '../../../core/db/tenant.repository';
import { OtpCode, OTP_CODE_COLUMNS } from '../entities/otp-code.entity';

const T = OTP_CODE_COLUMNS.TABLE;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_TTL_MINUTES = 5;

export class OtpCodeRepository extends TenantRepository<OtpCode> {
    /** errorIfOtpAlreadyActive: latest unexpired+unused row for (type,value,action). */
    async latestUnexpired(email: string, action: string): Promise<{ created_at: Date } | null> {
        const rows = (await this.query(
            `SELECT created_at FROM ${T}
             WHERE email = $1 AND action = $2 AND expires_at > now() AND is_used = false
             ORDER BY created_at DESC LIMIT 1`,
            [email, action],
        )) as Array<{ created_at: Date }>;
        return rows.length > 0 ? rows[0]! : null;
    }

    /** errorIfOtpNotValidated: the latest active row (attempts < cap). */
    async latestActive(email: string, action: string): Promise<{ id: string; code: string } | null> {
        const rows = (await this.query(
            `SELECT id, code FROM ${T}
             WHERE email = $1 AND action = $2 AND is_used = false AND expires_at > now() AND attempts < $3
             ORDER BY created_at DESC LIMIT 1`,
            [email, action, OTP_MAX_ATTEMPTS],
        )) as Array<{ id: string; code: string }>;
        return rows.length > 0 ? rows[0]! : null;
    }

    /** storeOtp: invalidate older unused rows, then insert the hashed code. */
    async store(email: string, type: string, action: string, codeHash: string): Promise<void> {
        await this.query(`UPDATE ${T} SET is_used = true WHERE email = $1 AND action = $2 AND is_used = false`, [
            email,
            action,
        ]);
        await this.query(
            `INSERT INTO ${T} (email, type, action, code, expires_at, is_used, attempts, created_at, updated_at)
             VALUES ($1, $2, $3, $4, now() + interval '5 minutes', false, 0, now(), now())`,
            [email, type, action, codeHash],
        );
    }

    async markUsed(id: string): Promise<void> {
        await this.query(`UPDATE ${T} SET is_used = true, updated_at = now() WHERE id = $1`, [id]);
    }

    async recordFailedAttempt(id: string): Promise<void> {
        await this.query(`UPDATE ${T} SET attempts = attempts + 1, updated_at = now() WHERE id = $1`, [id]);
    }
}
