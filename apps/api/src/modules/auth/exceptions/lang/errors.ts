// Port of Modules\Auth\lang\en\errors.php (registered as module 'auth').
// Code → key: `auth.credentials.invalid` resolves to AUTH_ERRORS.credentials.invalid.
import { registerErrorCatalog } from '../../../../core/errors/i18n/messages';

export const AUTH_ERRORS = {
    role: {
        creation_failed: 'The role could not be created. Please try again.',
        update_failed: 'The role could not be updated. Please try again.',
        deletion_failed: 'The role could not be deleted. Please try again.',
        in_use: 'This role is assigned to one or more users. Reassign them first, then delete the role.',
    },
    account: {
        already_active: 'Your account is already activated.',
        not_active: 'Please activate your account before processing your request.',
    },
    credentials: {
        invalid: 'The username or password you entered is incorrect.',
    },
    otp: {
        too_many_requests: 'Please wait a moment before requesting a new OTP.',
        invalid: 'The OTP you entered is invalid or has expired.',
    },
    sign_in: {
        locked: 'Too many failed sign-in attempts. Your account is locked for :minutes minutes.',
        busy: 'Sign-in is temporarily unavailable. Please try again shortly.',
    },
    two_factor: {
        invalid_code: 'The verification code is invalid or has expired',
        challenge_invalid: 'The challenge is invalid or expired',
        too_many_attempts: 'Too many verification attempts. Try again later.',
        // NOTE: not_enrolled / already_enrolled intentionally ABSENT — Laravel's
        // errors.php has no strings for them, so the envelope renders the code
        // itself (fallback rule). Same for sso.* below (pass-7 correction).
    },
    google: {
        invalid_token: 'Sign-in with Google failed. Please try again.',
        nonce_invalid: 'Sign-in with Google expired. Please try again.',
        disabled: 'Sign-in with Google is currently unavailable.',
        email_unverified: 'Sign-in with Google failed because the email address could not be verified.',
        email_exists: 'An account with this email already exists. Please sign in with your password.',
        admin_forbidden: 'Sign-in with Google is unavailable for this account.',
        unavailable: 'Sign-in with Google is temporarily unavailable. Please try again.',
    },
    // NOTE: sso.ticket_invalid / sso.unavailable intentionally ABSENT — no
    // Laravel lang strings at freeze; the envelope renders the code itself.
};

registerErrorCatalog('auth', AUTH_ERRORS);
