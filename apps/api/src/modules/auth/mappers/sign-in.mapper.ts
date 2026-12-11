// Port of Modules\Auth\Transformers\Public\{Auth\SignInResource,
// User\UserResource}. `settings` {currency,language} comes from the Core
// gateway (getDefaultCurrency/getDefaultLanguage), which has no real
// registration yet — reproduced as nulls and FLAGGED as deferred to the
// Core/Setting phase (the oracle returns populated objects).
import type { SignInSuccess } from '../actions/public/sign-in.action';

/** The subset UserResource reads (AuthUserRow and the 2FA path both satisfy it). */
export interface UserResourceInput {
    id: string | number;
    email: string;
    email_verified_at: Date | null;
    is_active: boolean;
    comment: string | null;
}

export function toUserResource(user: UserResourceInput, tenantId: number | null): Record<string, unknown> {
    return {
        id: Number(user.id),
        email: user.email,
        email_verified_at: user.email_verified_at === null ? null : new Date(user.email_verified_at).toISOString(),
        is_active: user.is_active,
        comment: user.comment ?? null,
        tenant_id: tenantId,
    };
}

export function toSignInResponse(result: SignInSuccess, tenantId: number | null): Record<string, unknown> {
    return {
        data: {
            token: result.token,
            user: toUserResource(result.user, tenantId),
            memberships: result.memberships,
            active_tenant: result.active_tenant,
            settings: { currency: null, language: null },
        },
    };
}
