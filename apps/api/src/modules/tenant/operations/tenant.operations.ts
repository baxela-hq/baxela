// Port of Modules\Tenant\Operations\* — the 8 central operations (§6.5).
// They are payload carriers; the owning action's execute() is the registered
// handler. The Nest registry keys on the class name (operationName()).
import { CentralOperation } from '../../../core/tenancy/central-operations';

export class CreateTenantOperation extends CentralOperation {
    constructor(public readonly data: Record<string, unknown>) {
        super();
    }
}

export class UpdateTenantOperation extends CentralOperation {
    constructor(
        public readonly tenantId: number,
        public readonly data: Record<string, unknown>,
    ) {
        super();
    }
}

export class SetTenantStatusOperation extends CentralOperation {
    constructor(
        public readonly tenantId: number,
        public readonly status: string,
    ) {
        super();
    }
}

export class DeleteTenantOperation extends CentralOperation {
    constructor(public readonly tenantId: number) {
        super();
    }
}

export class AttachTenantDomainOperation extends CentralOperation {
    constructor(
        public readonly tenantId: number,
        public readonly domain: string,
        public readonly isPrimary: boolean,
    ) {
        super();
    }
}

export class ReleaseTenantDomainOperation extends CentralOperation {
    constructor(
        public readonly tenantId: number,
        public readonly domainId: number,
    ) {
        super();
    }
}

export class IssueDomainChallengeOperation extends CentralOperation {
    constructor(
        public readonly tenantId: number,
        public readonly domainId: number,
    ) {
        super();
    }
}

export class VerifyTenantDomainOperation extends CentralOperation {
    constructor(
        public readonly tenantId: number,
        public readonly domainId: number,
    ) {
        super();
    }
}