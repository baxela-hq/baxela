// Port of Actions\Admin\NewsletterSubscriber\ListNewsletterSubscriberAction.
import { Injectable } from '@nestjs/common';
import { makePage } from '../../../../core/http/mapper';
import type { LengthAwarePage } from '../../../../core/http/paginator';
import { QueryService, exact, partial } from '../../../../core/query/query.service';
import { NEWSLETTER_SUBSCRIBER_COLUMNS, type NewsletterSubscriber } from '../../entities/newsletter-subscriber.entity';
import { NewsletterSubscriberRepository } from '../../repositories/newsletter-subscriber.repository';

@Injectable()
export class ListNewsletterSubscriberAction {
    constructor(
        private readonly subscribers: NewsletterSubscriberRepository,
        private readonly query: QueryService,
    ) {}

    async handle(query: Record<string, unknown>): Promise<LengthAwarePage<NewsletterSubscriber>> {
        const qb = this.subscribers.scopedQb(NEWSLETTER_SUBSCRIBER_COLUMNS.TABLE);
        this.query.apply(
            qb,
            {
                filters: [
                    exact(NEWSLETTER_SUBSCRIBER_COLUMNS.STATUS),
                    partial(NEWSLETTER_SUBSCRIBER_COLUMNS.EMAIL),
                ],
                sorts: [
                    { name: NEWSLETTER_SUBSCRIBER_COLUMNS.ID },
                    { name: NEWSLETTER_SUBSCRIBER_COLUMNS.CREATED_AT },
                ],
                trailingSorts: [{ field: NEWSLETTER_SUBSCRIBER_COLUMNS.ID, direction: 'DESC' }],
            },
            query,
        );
        const { skip, take } = this.query.pagination(query);
        const [items, total] = await qb.skip(skip).take(take).getManyAndCount();
        return makePage(items, total, query);
    }
}
