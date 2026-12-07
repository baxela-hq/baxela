// Port of Modules\Core\Contracts\Events\Content\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

export class PagePublishedEvent extends DomainEvent {
    constructor() {
        super();
    }
}

export class PageUnpublishedEvent extends DomainEvent {
    constructor() {
        super();
    }
}

export class PostCommentApprovedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly post_id: number,
        public readonly user_id: number,
        public readonly parent_id: number | null,
        public readonly body: string,
        public readonly status: string,
        public readonly created_at: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class PostCommentCreatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly post_id: number,
        public readonly user_id: number,
        public readonly parent_id: number | null,
        public readonly body: string,
        public readonly status: string,
        public readonly created_at: string,
        public readonly updated_at: string
    ) {
        super();
    }
}
