// Port of Modules\Auth\Exceptions\{ErrorCodeEnum, AuthException,
// InvalidCredentialsException, AccountNotActivatedException}. Every factory
// keeps the Laravel code + httpStatus byte-identical.
import { BaseException } from '../../../core/errors/base.exception';

export const AUTH_CODES = {
    ROLE_CREATION_FAILED: 'auth.role.creation_failed',
    ROLE_UPDATE_FAILED: 'auth.role.update_failed',
    ROLE_DELETION_FAILED: 'auth.role.deletion_failed',
    ROLE_IN_USE: 'auth.role.in_use',
    OTP_TOO_MANY_REQUESTS: 'auth.otp.too_many_requests',
    OTP_INVALID: 'auth.otp.invalid',
    AUTH_INVALID_CREDENTIALS: 'auth.credentials.invalid',
    AUTH_ACCOUNT_ALREADY_ACTIVATED: 'auth.account.already_active',
    AUTH_ACCOUNT_NOT_ACTIVATED: 'auth.account.not_active',
    AUTH_SIGN_IN_LOCKED: 'auth.sign_in.locked',
    AUTH_SIGN_IN_BUSY: 'auth.sign_in.busy',
    AUTH_SSO_TICKET_INVALID: 'auth.sso.ticket_invalid',
    AUTH_SSO_UNAVAILABLE: 'auth.sso.unavailable',
    TWO_FACTOR_INVALID_CODE: 'auth.two_factor.invalid_code',
    TWO_FACTOR_CHALLENGE_INVALID: 'auth.two_factor.challenge_invalid',
    TWO_FACTOR_TOO_MANY_ATTEMPTS: 'auth.two_factor.too_many_attempts',
    TWO_FACTOR_NOT_ENROLLED: 'auth.two_factor.not_enrolled',
    TWO_FACTOR_ALREADY_ENROLLED: 'auth.two_factor.already_enrolled',
    GOOGLE_INVALID_TOKEN: 'auth.google.invalid_token',
    GOOGLE_NONCE_INVALID: 'auth.google.nonce_invalid',
    GOOGLE_DISABLED: 'auth.google.disabled',
    GOOGLE_EMAIL_UNVERIFIED: 'auth.google.email_unverified',
    GOOGLE_EMAIL_EXISTS: 'auth.google.email_exists',
    GOOGLE_ADMIN_FORBIDDEN: 'auth.google.admin_forbidden',
    GOOGLE_UNAVAILABLE: 'auth.google.unavailable',
} as const;

/** ErrorCodeEnum::AUTH_INVALID_CREDENTIALS — 401. */
export class InvalidCredentialsException extends BaseException {
    constructor() {
        super(AUTH_CODES.AUTH_INVALID_CREDENTIALS, 401);
    }
}

/** ErrorCodeEnum::AUTH_ACCOUNT_NOT_ACTIVATED — 400. */
export class AccountNotActivatedException extends BaseException {
    constructor(code: string = AUTH_CODES.AUTH_ACCOUNT_NOT_ACTIVATED, httpStatus = 400) {
        super(code, httpStatus);
    }
}

/** ErrorCodeEnum::OTP_INVALID — 400. */
export class InvalidOtpException extends BaseException {
    constructor() {
        super(AUTH_CODES.OTP_INVALID, 400);
    }
}

/** ErrorCodeEnum::OTP_TOO_MANY_REQUESTS — 400. */
export class OtpTooManyRequestsException extends BaseException {
    constructor() {
        super(AUTH_CODES.OTP_TOO_MANY_REQUESTS, 400);
    }
}

// Google sign-in (google-sign-in.md §4.6) — AuthException factories.
export class GoogleInvalidTokenException extends BaseException {
    constructor() { super(AUTH_CODES.GOOGLE_INVALID_TOKEN, 401); }
}
export class GoogleNonceInvalidException extends BaseException {
    constructor() { super(AUTH_CODES.GOOGLE_NONCE_INVALID, 401); }
}
export class GoogleDisabledException extends BaseException {
    constructor() { super(AUTH_CODES.GOOGLE_DISABLED, 403); }
}
export class GoogleEmailUnverifiedException extends BaseException {
    constructor() { super(AUTH_CODES.GOOGLE_EMAIL_UNVERIFIED, 403); }
}
export class GoogleEmailExistsException extends BaseException {
    constructor() { super(AUTH_CODES.GOOGLE_EMAIL_EXISTS, 409); }
}
export class GoogleAdminForbiddenException extends BaseException {
    constructor() { super(AUTH_CODES.GOOGLE_ADMIN_FORBIDDEN, 403); }
}
export class GoogleUnavailableException extends BaseException {
    constructor() { super(AUTH_CODES.GOOGLE_UNAVAILABLE, 503); }
}

// SSO builder tickets (E2) — AuthException factories.
export class SsoTicketInvalidException extends BaseException {
    constructor() { super(AUTH_CODES.AUTH_SSO_TICKET_INVALID, 401); }
}
export class SsoUnavailableException extends BaseException {
    constructor() { super(AUTH_CODES.AUTH_SSO_UNAVAILABLE, 503); }
}

/** AuthException::signInAccountLocked — 429 with retry meta (S.4). */
export class SignInLockedException extends BaseException {
    constructor(seconds: number, minutes: number) {
        super(AUTH_CODES.AUTH_SIGN_IN_LOCKED, 429, {
            retry_after_seconds: seconds,
            retry_after_minutes: minutes,
        }, true, { minutes });
    }
}

/** AuthException::signInBusy — fail-closed 503 on gate contention (S.4 D1-rev4). */
export class SignInBusyException extends BaseException {
    constructor() {
        super(AUTH_CODES.AUTH_SIGN_IN_BUSY, 503);
    }
}
