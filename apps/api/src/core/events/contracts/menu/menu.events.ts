// Port of Modules\Core\Contracts\Events\Menu\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class MenuCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly location: string,
        public readonly is_active: boolean,
        public readonly created_at: string
    ) {
        super();
    }
}

export class MenuDeletedEvent extends DomainEvent {
    constructor(
        public readonly id: number
    ) {
        super();
    }
}

export class MenuLinkCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly menu_id: number,
        public readonly parent_id: number | null,
        public readonly url: string,
        public readonly target: string,
        public readonly position: number | null,
        public readonly created_at: string
    ) {
        super();
    }
}

export class MenuLinkDeletedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly menu_id: number
    ) {
        super();
    }
}

export class MenuLinkUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly menu_id: number,
        public readonly parent_id: number | null,
        public readonly position: number | null
    ) {
        super();
    }
}

export class MenuUpdatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly location: string,
        public readonly is_active: boolean
    ) {
        super();
    }
}
