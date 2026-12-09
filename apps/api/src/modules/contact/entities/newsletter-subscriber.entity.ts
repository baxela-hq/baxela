// Port of Modules\Contact\Schemas\NewsletterSubscriber\NewsletterSubscriberSchema
// + NewsletterSubscriberStatusEnum. Store-owned (tenant_id trigger).
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS, TENANT_COLUMN } from '../../../core/entities/columns';

export const NEWSLETTER_SUBSCRIBER_STATUS = {
    SUBSCRIBED: 'subscribed',
    UNSUBSCRIBED: 'unsubscribed',
} as const;

export const NEWSLETTER_SUBSCRIBER_STATUSES = Object.values(NEWSLETTER_SUBSCRIBER_STATUS);
export type NewsletterSubscriberStatus =
    (typeof NEWSLETTER_SUBSCRIBER_STATUS)[keyof typeof NEWSLETTER_SUBSCRIBER_STATUS];

export const NEWSLETTER_SUBSCRIBER_COLUMNS = {
    TABLE: 'contact_newsletter_subscribers',
    ...PK_AND_TIMESTAMPS,
    ...TENANT_COLUMN,
    EMAIL: 'email',
    LOCALE: 'locale',
    STATUS: 'status',
} as const;

@Entity(NEWSLETTER_SUBSCRIBER_COLUMNS.TABLE)
export class NewsletterSubscriber extends BaseEntity {
    @Column({ name: TENANT_COLUMN.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @Column({ type: 'varchar', length: 255 })
    declare email: string;

    @Column({ type: 'varchar', length: 12, nullable: true })
    declare locale: string | null;

    @Column({ type: 'varchar', length: 255, default: NEWSLETTER_SUBSCRIBER_STATUS.SUBSCRIBED })
    declare status: string;
}
