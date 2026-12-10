// Port of the Tenant exceptions — thin BaseException subclasses carrying the
// module error codes (default httpStatus 400, isSafe true).
import { BaseException } from '../../../core/errors/base.exception';
import { TENANT_ERROR_CODES } from './error-codes';

export class TenantCreationFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.TENANT_CREATION_FAILED, 400);
    }
}
export class TenantUpdateFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.TENANT_UPDATE_FAILED, 400);
    }
}
export class TenantSlugTakenException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.TENANT_SLUG_TAKEN, 400);
    }
}
export class TenantStatusChangeFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.TENANT_STATUS_CHANGE_FAILED, 400);
    }
}
export class TenantDeletionFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.TENANT_DELETION_FAILED, 400);
    }
}
export class DomainAttachmentFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.DOMAIN_ATTACHMENT_FAILED, 400);
    }
}
export class DomainReleaseFailedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.DOMAIN_RELEASE_FAILED, 400);
    }
}
export class DomainInUseException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.DOMAIN_IN_USE, 400);
    }
}
export class DomainAlreadyAttachedException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.DOMAIN_ALREADY_ATTACHED, 400);
    }
}
export class DomainCoolingOffException extends BaseException {
    constructor(meta: Record<string, unknown> = {}) {
        super(TENANT_ERROR_CODES.DOMAIN_COOLING_OFF, 400, meta);
    }
}
export class DomainVerificationFailedException extends BaseException {
    constructor(httpStatus = 400) {
        super(TENANT_ERROR_CODES.DOMAIN_VERIFICATION_FAILED, httpStatus);
    }
}
export class DomainVerificationExpiredException extends BaseException {
    constructor() {
        super(TENANT_ERROR_CODES.DOMAIN_VERIFICATION_EXPIRED, 400);
    }
}