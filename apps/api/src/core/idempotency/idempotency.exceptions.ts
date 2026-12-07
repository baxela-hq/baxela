// Idempotency exceptions — 409 client-visible, safe.
import { BaseException } from '../errors/base.exception';

export class IdempotencyInProgressException extends BaseException {
    constructor() {
        super('core.idempotency.in_progress', 409, {}, true);
    }
}

export class IdempotencyUnresolvedException extends BaseException {
    constructor(meta: Record<string, unknown> = {}) {
        super('core.idempotency.unresolved', 409, meta, true);
    }
}

export class IdempotencyPrincipalMissingException extends BaseException {
    constructor() {
        super('core.idempotency.principal_missing', 422, {}, true);
    }
}
