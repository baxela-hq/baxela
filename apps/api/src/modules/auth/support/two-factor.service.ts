// Port of Modules\Auth\Support\TwoFactor\TwoFactorService (S.1 D1/D5/D8/D14).
// TOTP via otplib (`verifySync` with `afterTimeStep` == pragmarx/google2fa's
// `verifyKeyNewer`: it rejects steps <= the stored value and returns the
// matched step). Recovery codes are 10 chars from the 31-char no-ambiguity
// alphabet, format XXXXX-XXXXX, bcrypt-hashed at rest. Secrets are never
// logged.
import { Injectable } from '@nestjs/common';
import { compareSync, hashSync } from 'bcryptjs';
import { generateSecret, verifySync } from 'otplib';
import * as QRCode from 'qrcode';
import { randomInt } from 'node:crypto';

export const RECOVERY_CODE_COUNT = 8;
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RECOVERY_CODE_LENGTH = 10;

export interface TotpVerification {
    step: number;
}

@Injectable()
export class TwoFactorService {
    /** base32 secret, 32 chars (google2fa generateSecretKey(32)). */
    generateSecret(): string {
        return generateSecret();
    }

    /** otpauth URI wrapped as an inline SVG data URI (no CDN). */
    async qrCodeUri(secret: string, email: string): Promise<string> {
        const uri = `otpauth://totp/${encodeURIComponent(this.issuer())}:${encodeURIComponent(email)}?secret=${secret}&issuer=${encodeURIComponent(this.issuer())}`;
        const svg = await QRCode.toString(uri, { type: 'svg', margin: 1, width: 200 });
        return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    }

    private issuer(): string {
        return process.env['APP_NAME'] ?? 'Baxela';
    }

    /**
     * Verify a TOTP code with replay prevention (D8). `lastStep` is the
     * stored `two_factor_last_used_step` (nullable). Returns the matched step,
     * or null (invalid / replayed).
     */
    verifyCode(secret: string | null, code: string, lastStep: number | null): TotpVerification | null {
        if (secret === null || secret === '') return null;
        // A recovery code (11 chars) is not a 6-digit TOTP — otplib throws on
        // length; google2fa returns false. Fail closed so the caller's
        // recovery-code path runs.
        if (!/^\d{6}$/.test(code)) return null;
        const afterTimeStep = Math.max(0, lastStep ?? -1);
        let result: ReturnType<typeof verifySync>;
        try {
            result = verifySync({ secret, token: code, epochTolerance: 30, afterTimeStep });
        } catch {
            return null;
        }
        if (!result.valid) return null;
        const step = (result as { timeStep?: number }).timeStep;
        return typeof step === 'number' ? { step } : null;
    }

    /** D5: 8 codes, "XXXXX-XXXXX", plaintext returned once. */
    generateRecoveryCodes(): string[] {
        const codes: string[] = [];
        for (let i = 0; i < RECOVERY_CODE_COUNT; i++) {
            let raw = '';
            for (let j = 0; j < RECOVERY_CODE_LENGTH; j++) raw += RECOVERY_ALPHABET[randomInt(0, RECOVERY_ALPHABET.length)];
            codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`);
        }
        return codes;
    }

    hashRecoveryCodes(codes: string[]): string[] {
        return codes.map((code) => hashSync(code, 12));
    }

    normalizeRecoveryCode(code: string): string {
        return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    }

    /** Verify + consume a recovery code in place (returns the remaining hashes). */
    verifyAndConsumeRecoveryCode(hashes: string[] | null, submitted: string): { matched: boolean; remaining: string[] } {
        if (hashes === null || hashes.length === 0) return { matched: false, remaining: hashes ?? [] };
        const normalized = this.normalizeRecoveryCode(submitted);
        const formatted = `${normalized.slice(0, 5)}-${normalized.slice(5)}`;
        const remaining: string[] = [];
        let matched = false;
        for (const hash of hashes) {
            if (!matched && compareSync(formatted, hash)) {
                matched = true;
                continue; // remove the matched hash, keep the rest
            }
            remaining.push(hash);
        }
        return { matched, remaining };
    }

    remainingRecoveryCodes(hashes: string[] | null): number {
        return hashes === null ? 0 : hashes.length;
    }
}
