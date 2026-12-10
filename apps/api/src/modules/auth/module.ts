// Port of Modules\Auth\Schemas\Module (ADR-013: module metadata at the root).
export const AUTH_MODULE = {
    NAME: 'Auth',
    NAME_LOWER: 'auth',
    DB_PREFIX: 'auth_',
    ROUTE_PREFIX: 'auth',
} as const;

/** Port of Schemas\GuardsEnum — the permission guards in use. */
export const GUARDS = {
    WEB: 'web',
    USER_SESSION: 'user_session',
    USER: 'user',
} as const;

export type Guard = (typeof GUARDS)[keyof typeof GUARDS];

/** Port of Schemas\Otp\OtpCodeTypeEnum. */
export const OTP_TYPE = { EMAIL: 'email', MOBILE: 'mobile' } as const;

/** Port of Schemas\Otp\OtpCodeActionEnum. */
export const OTP_ACTION = { VERIFY_EMAIL: 'verify_email', FORGOT_PASSWORD: 'forgot_password' } as const;

/** Port of Schemas\TwoFactorChallenge\TwoFactorChallengeTypeEnum. */
export const TWO_FACTOR_TYPE = { SIGN_IN: 'sign_in', ENROLLMENT: 'enrollment' } as const;

/** Port of Schemas\SocialAccount\SocialProviderEnum. */
export const SOCIAL_PROVIDER = { GOOGLE: 'google' } as const;

/** Port of Models\Role's canonical role names. */
export const ROLES = {
    SUPER_ADMIN: 'super-admin',
    TENANT_OWNER: 'owner',
} as const;
