// Port of Modules\Auth\Actions\Public\Auth\GoogleSignInAction
// (google-sign-in.md invariant pipeline): ① flag ② verified credential +
// consumed nonce ③ resolve by (google, sub) — email NEVER identifies ④
// eligibility BEFORE any write (administrative → 403, email conflict →
// 409) ⑤ per-branch atomic transaction; issueToken ONLY in the
// active-account branch; Google dispatches are best-effort per-event.
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { hashSync } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { AUTH_CONFIG } from '../../config';
import {
    AccountNotActivatedException,
    GoogleAdminForbiddenException,
    GoogleDisabledException,
    GoogleEmailExistsException,
    GoogleEmailUnverifiedException,
    GoogleUnavailableException,
} from '../../exceptions/auth.exception';
import type { GoogleSignInDto } from '../../dto/google.dto';
import { AuthUserRepository } from '../../repositories/user.repository';
import { SocialAccountRepository } from '../../repositories/social-account.repository';
import { OtpService } from '../../support/otp.service';
import type { SignInContext } from '../../support/two-factor-challenge.service';
import { GoogleIdTokenVerifier, type GoogleIdentity } from '../../support/google/google-id-token-verifier';
import { CompleteAuthenticationAction } from './complete-authentication.action';
import { OtpRequestedEvent, UserSignedUpEvent } from '../../../../core/events/contracts/auth/auth.events';

export type GoogleOutcome =
    | { kind: 'token'; token: string; userId: number; email: string }
    | { kind: 'requires_activation'; email: string };

export interface GoogleRequestBits {
    userAgent: string | undefined;
    cartToken: string | undefined;
}

@Injectable()
export class GoogleSignInAction {
    private readonly logger = new Logger(GoogleSignInAction.name);

    constructor(
        private readonly verifier: GoogleIdTokenVerifier,
        private readonly complete: CompleteAuthenticationAction,
        private readonly users: AuthUserRepository,
        private readonly socials: SocialAccountRepository,
        private readonly otp: OtpService,
        private readonly events: EventEmitter2,
    ) {}

    async handle(dto: GoogleSignInDto, bits: GoogleRequestBits): Promise<GoogleOutcome> {
        // ① Feature flag.
        if (!AUTH_CONFIG.google.enabled) throw new GoogleDisabledException();

        const clientId = (AUTH_CONFIG.google.clientId ?? '').trim();
        if (clientId === '') throw new GoogleUnavailableException();

        // ② Cryptographic verification + atomic nonce consumption (burned here,
        // never restored — invariants 4/5).
        const identity = await this.verifier.verify(dto.credential, clientId);

        try {
            return await this.authenticate(identity, dto, bits);
        } catch (error) {
            // Unique-violation races re-resolve once; anything else propagates.
            if (!this.isUniqueViolation(error)) throw error;
            return this.authenticate(identity, dto, bits);
        }
    }

    private async authenticate(identity: GoogleIdentity, dto: GoogleSignInDto, bits: GoogleRequestBits): Promise<GoogleOutcome> {
        const context = this.buildContext(dto, bits);

        // ③ Provider-pair lookup first — `sub` is the permanent identity.
        const social = await this.socials.findByProviderSub('google', identity.sub);
        if (social !== null) {
            const linked = await this.users.findAuthById(social.userId);
            if (linked === null) throw new GoogleUnavailableException();
            return this.signInLinked(linked, context);
        }

        // ④ No link: an existing email must never be silently attached.
        const existing = await this.users.findAuthByEmail(identity.email);
        if (existing !== null) {
            await this.errorIfAdministrative(Number(existing.id));
            throw new GoogleEmailExistsException();
        }

        // ⑤ New identity — the email class decides the branch.
        if (identity.emailClass !== 'third_party') {
            if (!identity.emailVerified) throw new GoogleEmailUnverifiedException();

            const created = await this.users.manager.transaction(async (m) => {
                const userId = await this.users.createGoogleUser(identity.email, this.unknowablePassword(), true, m);
                await this.socials.createTx(m, userId, 'google', identity.sub);
                const tokenResult = await this.complete.begin({ id: userId, email: identity.email, isActive: true }, context, m);
                return { userId, tokenResult };
            });

            this.complete.dispatchEventsBestEffort(
                { id: created.userId, email: identity.email, isActive: true },
                context,
                created.tokenResult.device_is_new,
            );
            return { kind: 'token', token: created.tokenResult.token, userId: created.userId, email: identity.email };
        }

        // Third-party: inactive+unverified; the OTP proves mailbox ownership.
        // No token, no device, ever, before activation.
        const created = await this.users.manager.transaction(async (m) => {
            const userId = await this.users.createGoogleUser(identity.email, this.unknowablePassword(), false, m);
            await this.socials.createTx(m, userId, 'google', identity.sub);
            const otpCode = await this.otp.persistActivationOtp(identity.email);
            return { userId, otpCode };
        });

        // afterCommit best-effort (registered inside the tx in Laravel): each
        // event isolated; a dispatch failure never fails the committed request.
        this.dispatchActivationEventsBestEffort(created.userId, identity.email, created.otpCode);
        return { kind: 'requires_activation', email: identity.email };
    }

    private async signInLinked(user: Awaited<ReturnType<AuthUserRepository['findAuthById']>>, context: SignInContext): Promise<GoogleOutcome> {
        const authed = user!;
        await this.errorIfAdministrative(Number(authed.id));

        if (!authed.is_active) return this.activationResend(authed.email, authed.email_verified_at !== null);

        const subject = { id: Number(authed.id), email: authed.email, isActive: authed.is_active };
        const tokenResult = await this.complete.begin(subject, context);
        this.complete.dispatchEventsBestEffort(subject, context, tokenResult.device_is_new);
        return { kind: 'token', token: tokenResult.token, userId: subject.id, email: subject.email };
    }

    /** Existing inactive linked identity: resend only — no token/device/events. */
    private async activationResend(email: string, verified: boolean): Promise<GoogleOutcome> {
        if (verified) {
            // Verified but deactivated — nothing an OTP would change (400).
            throw new AccountNotActivatedException();
        }
        const otpCode = await this.otp.mintOtp(email, 'verify_email');
        if (otpCode === null) throw new GoogleEmailExistsException();
        try {
            this.events.emit(OtpRequestedEvent.eventName(), new OtpRequestedEvent(email, otpCode, 'verify_email'));
        } catch (error) {
            this.logger.warn(`Google sign-in: otp_requested dispatch failed for ${email}: ${error instanceof Error ? error.message : String(error)}`);
        }
        return { kind: 'requires_activation', email };
    }

    private async errorIfAdministrative(userId: number): Promise<void> {
        if (await this.users.hasAnyRoleOrPermission(userId)) throw new GoogleAdminForbiddenException();
    }

    private dispatchActivationEventsBestEffort(userId: number, email: string, otpCode: string): void {
        try {
            this.events.emit(UserSignedUpEvent.eventName(), new UserSignedUpEvent(userId, email, new Date().toISOString()));
        } catch (error) {
            this.logger.warn(`Google sign-in: user_signed_up dispatch failed for user ${userId}: ${error instanceof Error ? error.message : String(error)}`);
        }
        try {
            this.events.emit(OtpRequestedEvent.eventName(), new OtpRequestedEvent(email, otpCode, 'verify_email'));
        } catch (error) {
            this.logger.warn(`Google sign-in: otp_requested dispatch failed for user ${userId}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    /** Unknowable by design: social accounts have no password (Str::random(40) parity, hashed). */
    private unknowablePassword(): string {
        return hashSync(randomBytes(30).toString('base64url'), 12);
    }

    private isUniqueViolation(error: unknown): boolean {
        const code = (error as { code?: unknown })?.code;
        return code === '23505';
    }

    /** BuildsSignInContext (verbatim semantics). */
    private buildContext(dto: GoogleSignInDto, bits: GoogleRequestBits): SignInContext {
        const given = dto.device_name;
        const deviceName =
            typeof given === 'string' && given !== ''
                ? given.slice(0, 100)
                : (bits.userAgent ?? '').replace(/\s+/g, ' ').trim().slice(0, 100) || 'unknown-device';
        return { device_name: deviceName, remember: dto.remember ?? true, cart_token: bits.cartToken ?? null };
    }
}
