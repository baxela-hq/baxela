// Port of Admin\NewsletterSubscriber\NewsletterSubscriberResource.
import type { NewsletterSubscriber } from '../entities/newsletter-subscriber.entity';

export interface NewsletterSubscriberResponse {
    id: string;
    email: string;
    locale: string | null;
    status: string;
    created_at: Date | null;
    updated_at: Date | null;
}

export function toNewsletterSubscriber(subscriber: NewsletterSubscriber): NewsletterSubscriberResponse {
    return {
        id: subscriber.id,
        email: subscriber.email,
        locale: subscriber.locale,
        status: subscriber.status,
        created_at: subscriber.createdAt,
        updated_at: subscriber.updatedAt,
    };
}
