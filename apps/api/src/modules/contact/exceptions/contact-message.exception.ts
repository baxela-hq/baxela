import { BaseException } from '../../../core/errors/base.exception';
import { CONTACT_ERROR_CODES } from './error-codes';

// Port of Modules\Contact\Exceptions\ContactMessage\*Exception (all default
// httpStatus 400, isSafe true; code overridable for parity with the PHP ctor).
export class CreationFailedException extends BaseException {
    constructor(meta: Record<string, unknown> = {}) {
        super(CONTACT_ERROR_CODES.MESSAGE_CREATION_FAILED, 400, meta, true);
    }
}

export class StatusUpdateFailedException extends BaseException {
    constructor(meta: Record<string, unknown> = {}) {
        super(CONTACT_ERROR_CODES.MESSAGE_STATUS_UPDATE_FAILED, 400, meta, true);
    }
}

export class DeletionFailedException extends BaseException {
    constructor(meta: Record<string, unknown> = {}) {
        super(CONTACT_ERROR_CODES.MESSAGE_DELETION_FAILED, 400, meta, true);
    }
}
