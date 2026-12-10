// Port of Actions\Admin\NewsletterSubscriber\ListNewsletterSubscriberAction.
import { Injectable } from '@nestjs/common';
import { makePage } from '../../../../core/http/mapper';
import type { LengthAwarePage } from '../../../../core/http/paginator';
import { QueryService, exact, partial } from '../../../../core/query/query.service';
import { NEWSLETTER_SUBSCRIBER_COLUMNS } from '../../entities/newsletter-subscriber.entity';
import { NewsletterSubscriberRepository } from '../../repositories/newsletter-subscriber.repository';
import {
    toNewsletterSubscriber,
    type NewsletterSubscriberResponse,
} from '../../mappers/newsletter-subscriber.mapper';

@Injectable()
export class ListNewsletterSubscriberAction {
    constructor(
        private readonly subscribers: NewsletterSubscriberRepository,
        private readonly query: QueryService,
    ) {}

    async handle(query: Record<string, unknown>): Promise<LengthAwarePage<NewsletterSubscriberResponse>> {
        const qb = this.subscribers.scopedQb(NEWSLETTER_SUBSCRIBER_COLUMNS.TABLE);
        // Laravel's explicit ->orderBy(id, 'desc') is the PRIMARY order —
        // requested sorts are secondary (same as the messages list).
        qb.orderBy(`${qb.alias}.${NEWSLETTER_SUBSCRIBER_COLUMNS.ID}`, 'DESC');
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
            },
            query,
        );
        const { skip, take } = this.query.pagination(query);
        const [items, total] = await qb.skip(skip).take(take).getManyAndCount();
        // NewsletterSubscriberResource::collection — every row through the mapper.
        return makePage(items.map(toNewsletterSubscriber), total, query);
    }
}
