// Port of Actions\Admin\ContactMessage\ListContactMessageAction (spatie
// filters/sorts + pagination via the kernel QueryService).
import { Injectable } from '@nestjs/common';
import { makePage } from '../../../../core/http/mapper';
import type { LengthAwarePage } from '../../../../core/http/paginator';
import { QueryService, exact, partial } from '../../../../core/query/query.service';
import { CONTACT_MESSAGE_COLUMNS } from '../../entities/contact-message.entity';
import { ContactMessageRepository } from '../../repositories/contact-message.repository';
import { toAdminContactMessage, type AdminContactMessageResponse } from '../../mappers/contact-message.mapper';

@Injectable()
export class ListContactMessageAction {
    constructor(
        private readonly messages: ContactMessageRepository,
        private readonly query: QueryService,
    ) {}

    async handle(query: Record<string, unknown>): Promise<LengthAwarePage<AdminContactMessageResponse>> {
        const qb = this.messages.scopedQb(CONTACT_MESSAGE_COLUMNS.TABLE);
        // Laravel's explicit ->orderBy(id, 'desc') is the PRIMARY order —
        // spatie appends requested sorts after it, so requested sorts are
        // secondary (a requested sort never reorders the id-desc stream).
        // Applied before query.apply for the same ORDER BY composition.
        qb.orderBy(`${qb.alias}.${CONTACT_MESSAGE_COLUMNS.ID}`, 'DESC');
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
            },
            query,
        );
        const { skip, take } = this.query.pagination(query);
        const [items, total] = await qb.skip(skip).take(take).getManyAndCount();
        // ContactMessageResource::collection — every row through the mapper.
        return makePage(items.map(toAdminContactMessage), total, query);
    }
}
