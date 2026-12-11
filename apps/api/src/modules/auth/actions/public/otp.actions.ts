// Ports of SignUpAction + Request/Verify{AccountActivation,PasswordReset}
// Actions. Laravel's FormRequest `unique`/`exists` rules are enforced here
// (identical single-error 422 envelopes) because class-validator has no DB
// access without a container strategy.
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { hashSync } from 'bcryptjs';
import { BaseException } from '../../../../core/errors/base.exception';
import { USER_MORPH_TYPE } from '../../../../core/auth/user-morph';
import { TokenService } from '../../../../core/auth/token.service';
import { OtpRequestedEvent, UserSignedUpEvent } from '../../../../core/events/contracts/auth/auth.events';
import type { RequestActivationDto, RequestResetDto, SignUpDto, VerifyActivationDto, VerifyResetDto } from '../../dto/otp.dto';
import { AuthUserRepository } from '../../repositories/user.repository';
import { generateOtpCode, OtpService } from '../../support/otp.service';

function taken422(): BaseException {
    return new BaseException('http.422', 422, { errors: { email: ['The email has already been taken.'] } });
}
function invalidEmail422(): BaseException {
    return new BaseException('http.422', 422, { errors: { email: ['The selected email is invalid.'] } });
}

@Injectable()
export class SignUpAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly otp: OtpService,
        private readonly events: EventEmitter2,
    ) {}

    async handle(dto: SignUpDto): Promise<void> {
        // SignUpRequest `unique:auth_users` (enforced here; see file header).
        if ((await this.users.findAuthByEmail(dto.email)) !== null) throw taken422();

        const code = await this.otp.persistActivationOtp(dto.email);
        const userId = await this.users.insertInert(dto.email, hashSync(dto.password, 12));

        // dispatchActivationEvents — plain event() calls, exceptions propagate.
        const rows = (await this.users.query(`SELECT created_at FROM auth_users WHERE id = $1`, [userId])) as Array<{
            created_at: Date;
        }>;
        const createdAt = rows[0]!.created_at;
        this.events.emit(
            UserSignedUpEvent.eventName(),
            new UserSignedUpEvent(userId, dto.email, new Date(createdAt).toISOString()),
        );
        this.events.emit(OtpRequestedEvent.eventName(), new OtpRequestedEvent(dto.email, code, 'verify_email'));
    }
}

@Injectable()
export class RequestAccountActivationAction {
    constructor(private readonly otp: OtpService) {}
    async handle(dto: RequestActivationDto): Promise<void> {
        await this.otp.requestOtp(dto.email, 'verify_email');
    }
}

@Injectable()
export class VerifyAccountActivationAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly otp: OtpService,
    ) {}
    async handle(dto: VerifyActivationDto): Promise<void> {
        // FormRequest `exists:auth_users` runs BEFORE the OTP check.
        if ((await this.users.findAuthByEmail(dto.email)) === null) throw invalidEmail422();
        await this.otp.errorIfOtpNotValidated(dto.email, 'verify_email', dto.code);
        await this.otp.markVerifiedAndActive(dto.email);
    }
}

@Injectable()
export class RequestPasswordResetAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly otp: OtpService,
        private readonly events: EventEmitter2,
    ) {}
    async handle(dto: RequestResetDto): Promise<void> {
        // Anti-enumeration: unknown/unverified → same generic success.
        const user = await this.users.findAuthByEmail(dto.email);
        if (user === null || user.email_verified_at === null) return;
        await this.otp.errorIfOtpAlreadyActive(dto.email, 'forgot_password');
        const code = generateOtpCode();
        await this.otp.storeOtp(dto.email, 'forgot_password', code);
        this.events.emit(OtpRequestedEvent.eventName(), new OtpRequestedEvent(dto.email, code, 'forgot_password'));
    }
}

@Injectable()
export class VerifyPasswordResetAction {
    constructor(
        private readonly users: AuthUserRepository,
        private readonly otp: OtpService,
        private readonly tokens: TokenService,
    ) {}
    async handle(dto: VerifyResetDto): Promise<void> {
        const user = await this.users.findAuthByEmail(dto.email);
        if (user === null) throw invalidEmail422();
        await this.otp.errorIfOtpNotValidated(dto.email, 'forgot_password', dto.code);
        await this.users.query(`UPDATE auth_users SET password = $2, updated_at = now() WHERE id = $1`, [
            user.id,
            hashSync(dto.password, 12),
        ]);
        // A completed reset invalidates every existing session (VerifyPasswordResetAction).
        await this.tokens.deleteAllForUser(USER_MORPH_TYPE, user.id);
    }
}
