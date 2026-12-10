// Port of Modules\Auth\Actions\Public\Auth\SignInAction (password path) +
// the successful-completion sequence of CompleteAuthenticationAction
// (issueToken) + the S.4 lockout orchestration.
//
// DELIBERATE PARTIALS (documented for the owner's line review):
//  - S.1 two-factor branch is NOT ported: when 2FA is enabled AND the account
//    is enrolled (or is a forced super-admin), the action FAILS CLOSED with a
//    loud 500 — it never issues a token past a required second factor.
//  - The S.4 per-email cache gate (throughput only) is not ported.
//  - issueToken runs the steps sequentially; Laravel wraps them in one DB
//    transaction (user row lock + lockout bootstrap + device + token). The
//    lockout BOUNDARY check here is a plain read.
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { compareSync } from 'bcryptjs';
import { BaseException } from '../../../../core/errors/base.exception';
import { USER_MORPH_TYPE } from '../../../../core/auth/user-morph';
import { TokenService } from '../../../../core/auth/token.service';
import { NewDeviceSignInEvent, UserSignedInEvent } from '../../../../core/events/contracts/auth/auth.events';
import { TenantContextService } from '../../../../core/tenancy/tenant-context.service';
import { GatewayRegistry } from '../../../../core/gateways/gateway-registry';
import { GATEWAY_TOKENS } from '../../../../core/gateways/tokens';
import type { AccessGateway } from '../../../../core/gateways/interfaces/access.gateway';
import type { TenantGateway, TenantMembershipSummaryDto } from '../../../../core/gateways/interfaces/tenant.gateway';
import { AUTH_CONFIG } from '../../config';
import { AccountNotActivatedException, InvalidCredentialsException } from '../../exceptions/auth.exception';
import type { SignInDto } from '../../dto/sign-in.dto';
import { AuthUserRepository, type AuthUserRow } from '../../repositories/user.repository';
import { UserDeviceRepository } from '../../repositories/user-device.repository';
import { SignInLockoutService } from '../../services/sign-in-lockout.service';

export interface SignInResult {
    user: AuthUserRow;
    token: string;
    memberships: TenantMembershipSummaryDto[];
    active_tenant: TenantMembershipSummaryDto | null;
    /** Carried like Laravel's returned object; the resource ignores it. */
    device_is_new: boolean;
}

export interface SignInRequestBits {
    userAgent: string | undefined;
    cartToken: string | undefined;
}

@Injectable()
export class SignInAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly devices: UserDeviceRepository,
        private readonly lockout: SignInLockoutService,
        private readonly tokens: TokenService,
        private readonly registry: GatewayRegistry,
        private readonly context: TenantContextService,
        private readonly events: EventEmitter2,
    ) {}

    async handle(dto: SignInDto, bits: SignInRequestBits): Promise<SignInResult> {
        const emailHash = SignInLockoutService.emailKey(dto.email);

        await this.lockout.assertNotLocked(emailHash);

        const user = await this.users.findAuthByEmail(dto.email);
        const passwordOk = user !== null && compareSync(dto.password, user.password);

        if (!passwordOk) {
            // D2e: the caller answers 429 when the lock was established while
            // this request was in flight, not the generic credentials error.
            if ((await this.lockout.recordFailure(emailHash)) === 'locked_while_in_flight') {
                await this.lockout.throwLocked(emailHash);
            }
            throw new InvalidCredentialsException();
        }

        // D2f/D2h: the password verified — wipe the counter; a concurrently
        // established lock stops the flow (a valid password is not permission).
        if ((await this.lockout.clearAttempts(emailHash)) === 'locked_while_in_flight') {
            await this.lockout.throwLocked(emailHash);
        }

        const authed = user as AuthUserRow;
        if (authed.email_verified_at === null) throw new AccountNotActivatedException();
        if (!authed.is_active) throw new AccountNotActivatedException();

        // S.1 not ported — fail closed rather than issue a token past 2FA.
        if (AUTH_CONFIG.twoFactor.enabled && (await this.secondFactorRequired(authed))) {
            throw new BaseException('http.500', 500, { reason: 'two_factor_not_ported' }, false);
        }

        const result = await this.issueToken(authed, dto, bits);
        // CompleteAuthenticationAction::dispatchEvents — after the issuance
        // sequence, exactly like Laravel's post-commit dispatch (exceptions
        // propagate on this non-Google path).
        this.dispatchEvents(authed, result.device_is_new, dto, bits);
        return result;
    }

    /** UserSignedInEvent (+ NewDeviceSignInEvent on first sighting, S.4). */
    private dispatchEvents(user: AuthUserRow, deviceIsNew: boolean, dto: SignInDto, bits: SignInRequestBits): void {
        const now = new Date().toISOString();
        this.events.emit(
            UserSignedInEvent.eventName(),
            new UserSignedInEvent(Number(user.id), user.email, now, bits.cartToken ?? null),
        );
        if (deviceIsNew) {
            // Laravel passes Locale::fromRequest() (APP_LOCALE, default
            // 'en'); the port has no locale config yet — null until one
            // exists (the notification listeners that read it land at Z).
            this.events.emit(
                NewDeviceSignInEvent.eventName(),
                new NewDeviceSignInEvent(Number(user.id), user.email, this.deviceName(dto, bits.userAgent), now, null),
            );
        }
    }

    private async secondFactorRequired(user: AuthUserRow): Promise<boolean> {
        if (user.two_factor_confirmed_at !== null) return true;
        if (!AUTH_CONFIG.twoFactor.forceSuperAdmin) return false;
        const access = this.registry.resolve<AccessGateway>(GATEWAY_TOKENS.AUTH_ACCESS, 'AccessGateway');
        return access.isPlatformSuperAdmin(Number(user.id));
    }

    /** CompleteAuthenticationAction::issueToken — re-check, device, one-token-per-device, create. */
    private async issueToken(user: AuthUserRow, dto: SignInDto, bits: SignInRequestBits): Promise<SignInResult> {
        const userId = Number(user.id);
        const emailHash = SignInLockoutService.emailKey(user.email);
        await this.lockout.assertNotLocked(emailHash);

        if (!user.is_active) throw new AccountNotActivatedException();

        const deviceName = this.deviceName(dto, bits.userAgent);
        const deviceIsNew = await this.devices.register(userId, deviceName);

        // One token per device: replace this device's previous token.
        await this.deleteTokensForDevice(userId, deviceName);

        const remembered = dto.remember ?? true;
        const ttlDays = remembered ? AUTH_CONFIG.tokenTtl.days : AUTH_CONFIG.tokenTtl.shortDays;
        const issued = await this.tokens.issue({
            tokenableType: USER_MORPH_TYPE,
            tokenableId: userId,
            name: deviceName,
            abilities: ['*'],
            expiresAt: new Date(Date.now() + ttlDays * 86_400_000),
        });

        const tenants = this.registry.resolve<TenantGateway>(GATEWAY_TOKENS.TENANT, 'TenantGateway');
        const memberships = await tenants.membershipsFor(userId);

        return {
            user,
            token: issued.plaintext,
            memberships,
            active_tenant: memberships.length === 1 ? memberships[0]! : null,
            device_is_new: deviceIsNew,
        };
    }

    private async deleteTokensForDevice(userId: number, deviceName: string): Promise<void> {
        await this.users.manager.query(
            `DELETE FROM personal_access_tokens
             WHERE tokenable_type = $1 AND tokenable_id = $2 AND name = $3`,
            [USER_MORPH_TYPE, userId, deviceName],
        );
    }

    /** BuildsSignInContext: validated device_name, else the UA trimmed to 100. */
    private deviceName(dto: SignInDto, userAgent: string | undefined): string {
        const given = dto.device_name;
        if (typeof given === 'string' && given !== '') return given.slice(0, 100);
        const agent = (userAgent ?? '').replace(/\s+/g, ' ').trim();
        return agent.slice(0, 100) || 'unknown-device';
    }
}
