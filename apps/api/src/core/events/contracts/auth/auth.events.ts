// Port of Modules\Core\Contracts\Events\Auth\* — property names identical
// to the PHP classes (FillTrait props); constructor promotion replaces
// FillTrait::fill as the construction surface.
import { DomainEvent } from "../../domain-event";

/**
 * S.4: fired after commit when a successful sign-in used a device the
 * user has never been seen on before (auth_user_devices). The device
 * name is a client-reported label — the notification copy must not
 * claim verified identity (D6). Locale is captured at dispatch time
 * (Locale::fromRequest()) so the queued listener renders in the
 * recipient's language (D8, house pattern of OrderCreatedEvent).
 */
export class NewDeviceSignInEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly device_name: string,
        public readonly signed_in_at: string,
        public readonly locale: string | null = null
    ) {
        super();
    }
}

export class OtpRequestedEvent extends DomainEvent {
    constructor(
        public readonly email: string,
        public readonly code: string,
        public readonly action: string
    ) {
        super();
    }
}

export class UserActivatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class UserDeactivatedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly updated_at: string
    ) {
        super();
    }
}

export class UserEmailVerifiedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly email_verified_at: string
    ) {
        super();
    }
}

/**
 * A super-admin force-revoked ONE of a user's sessions (S.2). The audit
 * listener derives module/entity/action from this class name.
 */
export class UserSessionRevokedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly session_id: number | null = null,
        public readonly revoked_by: number | null = null
    ) {
        super();
    }
}

/**
 * A super-admin force-revoked ALL of a user's sessions (S.2). The audit
 * listener derives module/entity/action from this class name.
 */
export class UserSessionsRevokedEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly revoked_count: number,
        public readonly revoked_by: number | null = null
    ) {
        super();
    }
}

export class UserSignedInEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly signed_in_at: string,
        public readonly cart_token: string | null = null
    ) {
        super();
    }
}

export class UserSignedUpEvent extends DomainEvent {
    constructor(
        public readonly id: number,
        public readonly email: string,
        public readonly signed_up_at: string
    ) {
        super();
    }
}
