// Port of Modules\Core\Contracts\Events\AbstractBaseEvent + MustBeAudited.
// Contract events are cross-module announcements: producers construct them,
// the event bus delivers them, consumers (Notification, Audit, Webhooks)
// subscribe by class name. Payload props are readonly and snake_case in the
// serialized form (toArray parity) — keep property names identical to the
// PHP events.
export abstract class DomainEvent {
    readonly occurredAt: Date = new Date();

    /** class_basename parity: 'ContactMessageCreatedEvent'. */
    static eventName(): string {
        return this.name;
    }

    eventName(): string {
        return this.constructor.name;
    }

    toArray(): Record<string, unknown> {
        const payload = { ...this, occurredAt: this.occurredAt.toISOString() };
        return payload as unknown as Record<string, unknown>;
    }
}

/** Type-level marker (MustBeAudited): events the Audit module must record. */
export interface MustBeAudited {
    readonly _mustBeAudited?: true;
}
