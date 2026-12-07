// Port of Modules\Core\Contracts\Events\Cart\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class CartCheckedOutEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly user_id: number,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class CartCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number | null = null,
        public readonly user_id: number | null = null,
        public readonly updated_at: string | null = null
    ) {
        super();
    }
}

export class CartItemAddedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly cart_id: number,
        public readonly variant_id: number,
        public readonly quantity: number,
        public readonly price_snapshot: number,
        public readonly product_name_snapshot: string,
        public readonly created_at: string
    ) {
        super();
    }
}

export class CartItemRemovedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly cart_id: number,
        public readonly variant_id: number,
        public readonly quantity: number,
        public readonly price_snapshot: number,
        public readonly product_name_snapshot: string,
        public readonly created_at: string
    ) {
        super();
    }
}
