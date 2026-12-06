<?php

namespace Modules\Auth\Schemas;

class RouteSchema
{
    // Auth
    public const string PREFIX = 'auth';

    public const string ACCOUNT_PREFIX = 'account';

    public const string SIGN_UP = 'signup';

    public const string SIGN_IN = 'signin';

    // Admin → builder SSO handoff (E2): the builder redeems the ticket
    // the admin panel minted for it.
    public const string SSO_BUILDER_REDEEM = 'sso/builder-ticket/redeem';

    // Google sign-in (customers only): the credential submission and the
    // single-use nonce issuance.
    public const string SIGN_IN_GOOGLE = 'google';

    public const string GOOGLE_NONCE = 'google/nonce';

    public const string VERIFY_ACCOUNT_ACTIVATION = 'account-activation/verify';

    public const string REQUEST_ACCOUNT_ACTIVATION = 'account-activation/request';

    public const string REQUEST_PASSWORD_RESET = 'reset-password/request';

    public const string VERIFY_PASSWORD_RESET = 'reset-password/verify';

    // Profile
    public const string SIGN_OUT = 'sign-out';

    public const string ME = 'me';

    public const string SESSIONS = 'sessions';

    public const string SESSION = 'sessions/{id}';
}
