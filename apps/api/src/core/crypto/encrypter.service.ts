// Authenticated encryption for the encrypted 2FA columns (port of the
// `encrypted` / `encrypted:array` casts Laravel applies to
// two_factor_secret + two_factor_recovery_codes). AES-256-GCM with a random
// 12-byte IV per value; the key comes from APP_KEY (`base64:…` or 64-char hex,
// like Laravel's APP_KEY). Envelope: `v1:<iv>:<tag>:<ciphertext>` (base64).
//
// DELIBERATE DIVERGENCE: the byte format is NOT Laravel's AES-256-CBC JSON
// envelope — the Nest port owns baxela_nest, so cross-reads are not required;
// GCM (AEAD) is at least as strong. Fails CLOSED on any tamper/format error.
import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function decodeKey(raw: string): Buffer {
    const key = raw.startsWith('base64:') ? Buffer.from(raw.slice('base64:'.length), 'base64') : Buffer.from(raw, 'hex');
    if (key.length !== 32) throw new Error('APP_KEY must decode to 32 bytes (use "base64:<44 chars>" or 64 hex chars).');
    return key;
}

@Injectable()
export class Encrypter {
    private key: Buffer | null = null;

    /** Lazily resolves APP_KEY so a missing key never breaks boot. */
    private resolveKey(): Buffer {
        if (this.key === null) {
            const raw = process.env['APP_KEY'] ?? '';
            if (raw === '') throw new Error('APP_KEY is not set — 2FA secret storage requires it.');
            this.key = decodeKey(raw);
        }
        return this.key;
    }

    encrypt(plain: string): string {
        const iv = randomBytes(12);
        const cipher = createCipheriv('aes-256-gcm', this.resolveKey(), iv);
        const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
        const tag = cipher.getAuthTag();
        return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
    }

    /** Returns null on tamper / wrong format / no key (fail closed). */
    decrypt(payload: string): string | null {
        try {
            const parts = payload.split(':');
            if (parts.length !== 4 || parts[0] !== 'v1') return null;
            const decipher = createDecipheriv('aes-256-gcm', this.resolveKey(), Buffer.from(parts[1]!, 'base64'));
            decipher.setAuthTag(Buffer.from(parts[2]!, 'base64'));
            return Buffer.concat([decipher.update(Buffer.from(parts[3]!, 'base64')), decipher.final()]).toString('utf8');
        } catch {
            return null;
        }
    }

    encryptJson(value: unknown): string {
        return this.encrypt(JSON.stringify(value));
    }

    decryptJson<T>(payload: string | null): T | null {
        if (payload === null) return null;
        const plain = this.decrypt(payload);
        if (plain === null) return null;
        try {
            return JSON.parse(plain) as T;
        } catch {
            return null;
        }
    }
}
