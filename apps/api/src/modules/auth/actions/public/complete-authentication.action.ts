// Port of Modules\Auth\Actions\Public\Auth\CompleteAuthenticationAction
// (S.1 D15) — the authoritative successful-authentication sequence shared by
// the password and 2FA paths. issueToken is DB-only and accepts the caller's
// Tx (the 2FA path calls it INSIDE the user-locked transaction so a concurrent
// disable cannot interleave — D6); dispatchEvents runs after commit.
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { USER_MORPH_TYPE } from '../../../../core/auth/user-morph';
import { TokenService } from '../../../../core/auth/token.service';
import { NewDeviceSignInEvent, UserSignedInEvent } from '../../../../core/events/contracts/auth/auth.events';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { AUTH_CONFIG } from '../../config';
import { AccountNotActivatedException } from '../../exceptions/auth.exception';
import { UserDeviceRepository } from '../../repositories/user-device.repository';
import { SignInLockoutService } from '../../services/sign-in-lockout.service';
import type { SignInContext } from '../../support/two-factor-challenge.service';
import type { Tx } from '../../support/tx';

export interface AuthenticationSubject {
    id: number;
    email: string;
    isActive: boolean;
}

export interface TokenResult {
    token: string;
    device_is_new: boolean;
}

@Injectable()
export class CompleteAuthenticationAction {
    private readonly logger = new Logger(CompleteAuthenticationAction.name);

    constructor(
        private readonly devices: UserDeviceRepository,
        private readonly lockout: SignInLockoutService,
        private readonly tokens: TokenService,
        private readonly registry: GatewayRegistry,
        private readonly events: EventEmitter2,
    ) {}

    /** Begin the issuance steps; pass the caller's Tx to make it atomic (D6). */
    begin(user: AuthenticationSubject, context: SignInContext, manager?: Tx): Promise<TokenResult> {
        return this.issueToken(user, context, manager);
    }

    private async issueToken(user: AuthenticationSubject, context: SignInContext, manager?: Tx): Promise<TokenResult> {
        await this.lockout.assertNotLocked(SignInLockoutService.emailKey(user.email));
        if (!user.isActive) throw new AccountNotActivatedException();

        const deviceName = context.device_name ?? 'unknown-device';
        const deviceIsNew = await this.devices.register(user.id, deviceName, manager);

        // One token per device: replace this device's previous token.
        await this.deleteTokensForDevice(user.id, deviceName, manager);

        const remembered = context.remember ?? true;
        const ttlDays = remembered ? AUTH_CONFIG.tokenTtl.days : AUTH_CONFIG.tokenTtl.shortDays;
        const issued = await this.tokens.issue(
            {
                tokenableType: USER_MORPH_TYPE,
                tokenableId: user.id,
                name: deviceName,
                abilities: ['*'],
                expiresAt: new Date(Date.now() + ttlDays * 86_400_000),
            },
            manager,
        );

        return { token: issued.plaintext, device_is_new: deviceIsNew };
    }

    /** Post-commit side effects — never inside a rollback-able scope. */
    dispatchEvents(user: AuthenticationSubject, context: SignInContext, deviceIsNew: boolean): void {
        const now = new Date().toISOString();
        this.events.emit(
            UserSignedInEvent.eventName(),
            new UserSignedInEvent(user.id, user.email, now, context.cart_token ?? null),
        );
        if (deviceIsNew) {
            // Laravel passes Locale::fromRequest() (APP_LOCALE, default 'en');
            // the port has no locale config yet — null until one exists.
            this.events.emit(
                NewDeviceSignInEvent.eventName(),
                new NewDeviceSignInEvent(user.id, user.email, context.device_name ?? 'unknown-device', now, null),
            );
        }
    }

    /**
     * Google-only variant (CompleteAuthenticationAction::dispatchEventsBestEffort):
     * identical payloads/ordering/condition, but each dispatch is isolated in
     * its own try/catch — a failure never suppresses the other event and never
     * turns a committed authentication into an HTTP failure.
     */
    dispatchEventsBestEffort(user: AuthenticationSubject, context: SignInContext, deviceIsNew: boolean): void {
        const now = new Date().toISOString();
        try {
            this.events.emit(
                UserSignedInEvent.eventName(),
                new UserSignedInEvent(user.id, user.email, now, context.cart_token ?? null),
            );
        } catch (error) {
            this.logger.warn(`Google sign-in: user_signed_in dispatch failed for user ${user.id}: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (deviceIsNew) {
            try {
                this.events.emit(
                    NewDeviceSignInEvent.eventName(),
                    new NewDeviceSignInEvent(user.id, user.email, context.device_name ?? 'unknown-device', now, null),
                );
            } catch (error) {
                this.logger.warn(`Google sign-in: new_device_sign_in dispatch failed for user ${user.id}: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
    }

    private async deleteTokensForDevice(userId: number, deviceName: string, manager?: Tx): Promise<void> {
        await this.tokens.deleteForDevice(USER_MORPH_TYPE, userId, deviceName, manager);
    }
}
