// Port of Actions\Admin\ContactMessage\ListContactMessageAction (spatie
// filters/sorts + pagination via the kernel QueryService).
import { Injectable } from '@nestjs/common';
import { makePage } from '../../../../core/http/mapper';
import type { LengthAwarePage } from '../../../../core/http/paginator';
import { QueryService, exact, partial } from '../../../../core/query/query.service';
import { CONTACT_MESSAGE_COLUMNS, type ContactMessage } from '../../entities/contact-message.entity';
import { ContactMessageRepository } from '../../repositories/contact-message.repository';

@Injectable()
export class ListContactMessageAction {
    constructor(
        private readonly messages: ContactMessageRepository,
        private readonly query: QueryService,
    ) {}

    async handle(query: Record<string, unknown>): Promise<LengthAwarePage<ContactMessage>> {
        const qb = this.messages.scopedQb(CONTACT_MESSAGE_COLUMNS.TABLE);
        this.query.apply(
            qb,
            {
                filters: [
                    exact(CONTACT_MESSAGE_COLUMNS.STATUS),
                    partial(CONTACT_MESSAGE_COLUMNS.NAME),
                    partial(CONTACT_MESSAGE_COLUMNS.EMAIL),
                    partial(CONTACT_MESSAGE_COLUMNS.SUBJECT),
                ],
                sorts: [
                    { name: CONTACT_MESSAGE_COLUMNS.ID },
                    { name: CONTACT_MESSAGE_COLUMNS.STATUS },
                    { name: CONTACT_MESSAGE_COLUMNS.CREATED_AT },
                ],
                trailingSorts: [{ field: CONTACT_MESSAGE_COLUMNS.ID, direction: 'DESC' }],
            },
            query,
        );
        const { skip, take } = this.query.pagination(query);
        const [items, total] = await qb.skip(skip).take(take).getManyAndCount();
        return makePage(items, total, query);
    }
}
