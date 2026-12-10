// Port of Modules\Core\Contracts\Events\Support\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class TicketCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly subject: string,
        public readonly order_code: string | null,
        public readonly status: string,
        public readonly body: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

export class TicketDeletedEvent extends DomainEvent {
    constructor(
        public readonly id: number
    ) {
        super();
    }
}

export class TicketMessageCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly ticket_id: number,
        public readonly user_id: number,
        public readonly sender_user_id: number,
        public readonly sender: string,
        public readonly subject: string,
        public readonly order_code: string | null,
        public readonly body: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

export class TicketStatusUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly status: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}
