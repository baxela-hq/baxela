// Port of Modules\Auth\Support\Google\GoogleIdTokenVerifier
// (google-sign-in.md invariant 3 + §4.4) — strict OIDC verification:
// ① untrusted parse ② RS256 pin + JWKS key (cached ~6h, single-flight
// refresh) ③ signature ④ claims (iss/aud/azp/exp/nbf/iat-future/sub/
// email + genuine-boolean email_verified) ⑤ nonce presence ⑥ atomic
// consume ⑦ hd classification. No unverified-decode fallback; the raw
// token is never logged.
import { Injectable, Logger } from '@nestjs/common';
import { createPublicKey, createVerify, type KeyObject } from 'node:crypto';
import { GoogleInvalidTokenException, GoogleNonceInvalidException, GoogleUnavailableException } from '../../exceptions/auth.exception';
import { SignInNonceService } from './sign-in-nonce.service';

export type GoogleEmailClass = 'gmail' | 'workspace' | 'third_party';

export interface GoogleIdentity {
    sub: string;
    email: string;
    emailVerified: boolean;
    hd: string | null;
    emailClass: GoogleEmailClass;
}

const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const JWKS_CACHE_MS = 6 * 3600 * 1000;
const JWKS_MAX_BYTES = 65536;
const LEEWAY_SECONDS = 60;
const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
const GOOGLE_HOSTED_DOMAINS = ['gmail.com', 'googlemail.com'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOSTNAME_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/;

@Injectable()
export class GoogleIdTokenVerifier {
    private readonly logger = new Logger(GoogleIdTokenVerifier.name);
    private cache: { keys: Map<string, KeyObject>; expiresAt: number } | null = null;
    private inflight: Promise<Map<string, KeyObject> | null> | null = null;

    constructor(private readonly nonces: SignInNonceService) {}

    async verify(credential: string, clientId: string): Promise<GoogleIdentity> {
        const trimmed = clientId.trim();
        if (trimmed === '') throw new GoogleUnavailableException();

        // ① Untrusted parse — structure only.
        const parts = credential.split('.');
        if (parts.length !== 3 || parts.some((p) => p === '')) throw new GoogleInvalidTokenException();

        const header = this.decodeSegment<Record<string, unknown>>(parts[0]!);
        if (header === null) throw new GoogleInvalidTokenException();

        // ② RS256 pinning + key lookup.
        if (header['alg'] !== 'RS256') throw new GoogleInvalidTokenException();
        const kid = header['kid'];
        if (typeof kid !== 'string' || kid === '') throw new GoogleInvalidTokenException();

        // ③ Signature (exp/nbf enforced just after, with leeway).
        const keys = await this.resolveKeys(kid);
        const key = keys.get(kid);
        if (!key) throw new GoogleInvalidTokenException();
        if (!this.verifySignature(key, parts[0]!, parts[1]!, parts[2]!)) throw new GoogleInvalidTokenException();

        const claims = this.decodeSegment<Record<string, unknown>>(parts[1]!);
        if (claims === null) throw new GoogleInvalidTokenException();

        // exp/nbf (firebase/php-jwt enforces both with leeway).
        const now = Math.floor(Date.now() / 1000);
        const exp = claims['exp'];
        if (typeof exp !== 'number' || exp < now - LEEWAY_SECONDS) throw new GoogleInvalidTokenException();
        const nbf = claims['nbf'];
        if (nbf !== undefined && (typeof nbf !== 'number' || nbf > now + LEEWAY_SECONDS)) throw new GoogleInvalidTokenException();

        // ④ Claims.
        if (!ISSUERS.includes(String(claims['iss']))) throw new GoogleInvalidTokenException();
        if (!this.audienceMatches(claims, trimmed)) throw new GoogleInvalidTokenException();

        const sub = claims['sub'];
        if (typeof sub !== 'string' || sub === '' || sub.length > 255) throw new GoogleInvalidTokenException();

        const email = claims['email'];
        if (typeof email !== 'string' || email === '' || !EMAIL_RE.test(email)) throw new GoogleInvalidTokenException();

        const iat = claims['iat'];
        if (iat !== undefined && (typeof iat !== 'number' || iat > now + LEEWAY_SECONDS)) throw new GoogleInvalidTokenException();

        const emailVerified = claims['email_verified'];
        if (typeof emailVerified !== 'boolean') throw new GoogleInvalidTokenException();

        // ⑤ Nonce presence in the VERIFIED token (a body nonce never substitutes).
        const nonceClaim = claims['nonce'];
        if (typeof nonceClaim !== 'string' || nonceClaim === '') throw new GoogleNonceInvalidException();

        // ⑥ Atomic single-use consumption — never restored.
        if (!(await this.nonces.consume(nonceClaim))) throw new GoogleNonceInvalidException();

        // ⑦ Classification (hd malformed → reject, never downgrade).
        const hd = this.normalizedHostedDomain(claims['hd']);
        return {
            sub,
            email,
            emailVerified,
            hd,
            emailClass: this.classify(email, hd),
        };
    }

    private decodeSegment<T>(segment: string): T | null {
        try {
            const json = Buffer.from(segment, 'base64url').toString('utf8');
            const parsed = JSON.parse(json) as unknown;
            return parsed !== null && typeof parsed === 'object' ? (parsed as T) : null;
        } catch {
            return null;
        }
    }

    private verifySignature(key: KeyObject, headerB64: string, payloadB64: string, signatureB64: string): boolean {
        try {
            const verifier = createVerify('RSA-SHA256');
            verifier.update(`${headerB64}.${payloadB64}`);
            return verifier.verify(key, Buffer.from(signatureB64, 'base64url'));
        } catch {
            return false;
        }
    }

    /** aud/azp contract (GoogleIdTokenVerifier::audienceMatches). */
    private audienceMatches(claims: Record<string, unknown>, clientId: string): boolean {
        const aud = claims['aud'];
        let audiences: unknown[];
        if (typeof aud === 'string') audiences = [aud];
        else if (Array.isArray(aud)) audiences = aud;
        else return false;

        if (audiences.length === 0 || !audiences.includes(clientId)) return false;

        const azp = claims['azp'];
        if (audiences.length > 1 && (typeof azp !== 'string' || azp !== clientId)) return false;
        return azp === undefined || azp === clientId;
    }

    private normalizedHostedDomain(hd: unknown): string | null {
        if (hd === undefined || hd === null) return null;
        if (typeof hd !== 'string') throw new GoogleInvalidTokenException();
        const normalized = hd.trim().toLowerCase();
        if (normalized === '' || normalized.endsWith('.') || normalized.includes(' ') || !HOSTNAME_RE.test(normalized)) {
            throw new GoogleInvalidTokenException();
        }
        return normalized;
    }

    private classify(email: string, hd: string | null): GoogleEmailClass {
        const emailDomain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
        if (hd !== null) {
            if (emailDomain !== hd) throw new GoogleInvalidTokenException();
            return 'workspace';
        }
        return GOOGLE_HOSTED_DOMAINS.includes(emailDomain) ? 'gmail' : 'third_party';
    }

    /**
     * JWKS lookup with unknown-kid recovery: cache hit wins; a miss triggers
     * ONE single-flight refresh (~6h cache), then a hard rejection.
     */
    private async resolveKeys(kid: string): Promise<Map<string, KeyObject>> {
        const cached = this.cachedKeys();
        if (cached !== null && cached.has(kid)) return cached;

        const fetched = await this.fetchKeysSingleFlight();
        if (fetched === null) throw new GoogleUnavailableException();
        if (!fetched.has(kid)) throw new GoogleInvalidTokenException();
        return fetched;
    }

    private cachedKeys(): Map<string, KeyObject> | null {
        if (this.cache !== null && this.cache.expiresAt > Date.now()) return this.cache.keys;
        return null;
    }

    private async fetchKeysSingleFlight(): Promise<Map<string, KeyObject> | null> {
        if (this.inflight === null) {
            this.inflight = this.fetchJwks().finally(() => {
                this.inflight = null;
            });
        }
        return this.inflight;
    }

    private async fetchJwks(): Promise<Map<string, KeyObject> | null> {
        try {
            // GOOGLE_JWKS_URL is a dev/probe override (local JWKS stub); the
            // production default is Google's endpoint, exactly as Laravel.
            const url = process.env['GOOGLE_JWKS_URL'] ?? JWKS_URL;
            const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
            if (!res.ok) return null;
            const body = await res.text();
            if (body.length > JWKS_MAX_BYTES) {
                this.logger.warn('Google JWKS response exceeded the size cap.');
                return null;
            }
            const jwks = JSON.parse(body) as { keys?: Array<Record<string, unknown>> };
            if (!Array.isArray(jwks.keys)) return null;

            const keys = new Map<string, KeyObject>();
            for (const jwk of jwks.keys) {
                const kid = jwk['kid'];
                if (typeof kid !== 'string' || jwk['kty'] !== 'RSA') continue;
                try {
                    keys.set(kid, createPublicKey({ key: jwk as never, format: 'jwk' }));
                } catch {
                    // skip unusable keys — a missing kid fails closed downstream
                }
            }
            this.cache = { keys, expiresAt: Date.now() + JWKS_CACHE_MS };
            return keys;
        } catch (error) {
            this.logger.warn(`Google JWKS fetch failed: ${error instanceof Error ? error.message : String(error)}`);
            return null;
        }
    }
}
