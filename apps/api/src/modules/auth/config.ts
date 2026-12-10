// Port of Modules\Auth\config\config.php — env-driven, identical keys/defaults.
function num(name: string, fallback: number): number {
    const v = process.env[name];
    if (v === undefined || v === '') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
}

function bool(name: string, fallback: boolean): boolean {
    const v = process.env[name];
    if (v === undefined || v === '') return fallback;
    return ['1', 'true', 'yes', 'on'].includes(v.toLowerCase());
}

export const AUTH_CONFIG = {
    // Per-IP attempts per minute on the public auth endpoints (brute-force).
    rateLimit: {
        signIn: num('AUTH_SIGN_IN_RATE_LIMIT', 5),
        signUp: num('AUTH_SIGN_UP_RATE_LIMIT', 5),
        otpRequest: num('AUTH_OTP_REQUEST_RATE_LIMIT', 3),
        otpVerify: num('AUTH_OTP_VERIFY_RATE_LIMIT', 5),
    },
    // S.4 account lockout (thresholds/windows; the inactivity-reset window IS
    // lockoutMinutes — D2i).
    lockout: {
        maxAttempts: num('AUTH_LOCKOUT_MAX_ATTEMPTS', 5),
        lockoutMinutes: num('AUTH_LOCKOUT_MINUTES', 15),
    },
    // S.1 two-factor. enabled=false removes the sign-in challenge and forced
    // super-admin enrollment entirely (local dev).
    twoFactor: {
        enabled: bool('AUTH_TWO_FACTOR_ENABLED', true),
        forceSuperAdmin: bool('AUTH_TWO_FACTOR_FORCE_SUPER_ADMIN', true),
    },
    google: {
        enabled: bool('AUTH_GOOGLE_ENABLED', false),
        clientId: process.env['AUTH_GOOGLE_CLIENT_ID'] ?? null,
        nonceTtl: 300,
    },
    tokenTtl: {
        days: num('AUTH_TOKEN_TTL_DAYS', 7),
        shortDays: num('AUTH_TOKEN_SHORT_TTL_DAYS', 1),
    },
    sso: {
        ticketTtl: num('AUTH_SSO_TICKET_TTL', 120),
    },
} as const;
