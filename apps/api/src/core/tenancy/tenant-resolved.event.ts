// Port of Modules\Core\Support\Tenancy\TenantResolved — raised once
// identification establishes a serving tenant (multi-tenancy §3.1).
// Store-dependent consumers listen for it.
import { DomainEvent } from '../events/domain-event';
import type { TenantSnapshotDto } from '../gateways/interfaces/tenant.gateway';

export class TenantResolved extends DomainEvent {
    constructor(
        public readonly tenant: TenantSnapshotDto,
        /** The route audience the store was resolved for. */
        public readonly audience: string,
    ) {
        super();
    }
}
