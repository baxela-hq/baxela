// Port of Actions\Public\NewsletterSubscriber\SubscribeNewsletterAction.
// Idempotent: re-submitting a known email (even after unsubscribe) flips it
// back to subscribed instead of failing on the unique constraint.
import { Injectable } from '@nestjs/common';
import type { SubscribeNewsletterDto } from '../../dto/subscribe-newsletter.dto';
import {
    NEWSLETTER_SUBSCRIBER_STATUS,
    type NewsletterSubscriber,
} from '../../entities/newsletter-subscriber.entity';
import { NewsletterSubscriberRepository } from '../../repositories/newsletter-subscriber.repository';

@Injectable()
export class SubscribeNewsletterAction {
    constructor(private readonly subscribers: NewsletterSubscriberRepository) {}

    async handle(data: SubscribeNewsletterDto, locale: string | null): Promise<NewsletterSubscriber> {
        const existing = await this.subscribers.findOne({ where: { email: data.email } });
        if (existing) {
            existing.locale = locale;
            existing.status = NEWSLETTER_SUBSCRIBER_STATUS.SUBSCRIBED;
            return this.subscribers.save(existing);
        }
        return this.subscribers.save(
            this.subscribers.create({
                email: data.email,
                locale,
                status: NEWSLETTER_SUBSCRIBER_STATUS.SUBSCRIBED,
            }),
        );
    }
}
