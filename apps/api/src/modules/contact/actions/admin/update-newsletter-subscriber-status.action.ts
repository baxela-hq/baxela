// Port of Actions\Admin\NewsletterSubscriber\UpdateNewsletterSubscriberStatusAction.
import { Injectable, NotFoundException } from '@nestjs/common';
import type { UpdateNewsletterSubscriberStatusDto } from '../../dto/update-newsletter-subscriber-status.dto';
import type { NewsletterSubscriber } from '../../entities/newsletter-subscriber.entity';
import { NewsletterSubscriberRepository } from '../../repositories/newsletter-subscriber.repository';

@Injectable()
export class UpdateNewsletterSubscriberStatusAction {
    constructor(private readonly subscribers: NewsletterSubscriberRepository) {}

    async handle(id: string, data: UpdateNewsletterSubscriberStatusDto): Promise<NewsletterSubscriber> {
        const record = await this.subscribers.findOne({ where: { id } });
        if (!record) throw new NotFoundException();
        record.status = data.status;
        return this.subscribers.save(record);
    }
}
