// Port of the Membership exceptions — thin BaseException subclasses.
import { BaseException } from '../../../core/errors/base.exception';
import { TENANT_ERROR_CODES } from './error-codes';

export class AlreadyMemberException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.MEMBERSHIP_ALREADY_MEMBER, 400);
    }
}
export class LastOwnerException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.MEMBERSHIP_LAST_OWNER, 400);
    }
}
export class OwnershipRequiredException extends BaseException {
    constructor(meta: Record<string, unknown> = {}) {
        // Laravel: OwnershipRequiredException httpStatus 403 (golden-proven).
        super(TENANT_ERROR_CODES.MEMBERSHIP_OWNERSHIP_REQUIRED, 403, meta);
    }
}
export class InviteFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.MEMBERSHIP_INVITE_FAILED, 400);
    }
}
export class MembershipChangeFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.MEMBERSHIP_CHANGE_FAILED, 400);
    }
}
export class RoleSyncFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.MEMBERSHIP_ROLE_SYNC_FAILED, 400);
    }
}
export class OnboardingLimitReachedException extends BaseException {
    constructor(limit: number) {
        super(TENANT_ERROR_CODES.ONBOARDING_LIMIT_REACHED, 400, { limit });
    }
}
export class ProvisioningFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.ONBOARDING_FAILED, 400);
    }
}