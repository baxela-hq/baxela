// Port of Modules\Tenant\Exceptions\ErrorCodeEnum (module.entity.failure).
export const TENANT_ERROR_CODES = {
    TENANT_CREATION_FAILED: 'tenant.tenant.creation_failed',
    TENANT_UPDATE_FAILED: 'tenant.tenant.update_failed',
    TENANT_SLUG_TAKEN: 'tenant.tenant.slug_taken',
    TENANT_STATUS_CHANGE_FAILED: 'tenant.tenant.status_change_failed',
    TENANT_DELETION_FAILED: 'tenant.tenant.deletion_failed',
    DOMAIN_ATTACHMENT_FAILED: 'tenant.domain.attachment_failed',
    DOMAIN_RELEASE_FAILED: 'tenant.domain.release_failed',
    DOMAIN_IN_USE: 'tenant.domain.in_use',
    DOMAIN_ALREADY_ATTACHED: 'tenant.domain.already_attached',
    DOMAIN_COOLING_OFF: 'tenant.domain.cooling_off',
    DOMAIN_VERIFICATION_FAILED: 'tenant.domain.verification_failed',
    DOMAIN_VERIFICATION_EXPIRED: 'tenant.domain.verification_expired',
    ONBOARDING_LIMIT_REACHED: 'tenant.onboarding.limit_reached',
    ONBOARDING_FAILED: 'tenant.onboarding.failed',
    MEMBERSHIP_ALREADY_MEMBER: 'tenant.membership.already_member',
    MEMBERSHIP_LAST_OWNER: 'tenant.membership.last_owner',
    MEMBERSHIP_OWNERSHIP_REQUIRED: 'tenant.membership.ownership_required',
    MEMBERSHIP_INVITE_FAILED: 'tenant.membership.invite_failed',
    MEMBERSHIP_CHANGE_FAILED: 'tenant.membership.change_failed',
    MEMBERSHIP_ROLE_SYNC_FAILED: 'tenant.membership.role_sync_failed',
} as const;

export type TenantErrorCode = (typeof TENANT_ERROR_CODES)[keyof typeof TENANT_ERROR_CODES];