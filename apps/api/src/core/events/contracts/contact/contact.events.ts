import { DomainEvent } from '../../domain-event';

// Port of Modules\Core\Contracts\Events\Contact\* — property names identical
// to the PHP classes (FillTrait props).

export class ContactMessageCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly name: string,
        public readonly email: string,
        public readonly phone: string | null,
        public readonly subject: string,
        public readonly content: string,
        public readonly status: string,
        public readonly ip_address: string | null,
        public readonly created_at: string,
    ) {
        super();
    }
}

export class ContactMessageDeletedEvent extends DomainEvent {
    constructor(public readonly id: number) {
        super();
    }
}

export class ContactMessageStatusUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly status: string,
    ) {
        super();
    }
}
