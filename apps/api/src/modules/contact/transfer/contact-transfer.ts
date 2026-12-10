// Port of Modules\Contact\Transfer\ContactTransfer (R2-04: Contact is a
// standard transfer participant; ported in this phase, orchestrated by AD).
//
// Newsletter subscribers are the migratable audience (matched by email,
// upserted like the public subscribe flow); contact messages are
// correspondence history: export-only.
import { Injectable } from '@nestjs/common';
import {
    CONTACT_MESSAGE_COLUMNS,
    type ContactMessage,
} from '../entities/contact-message.entity';
import {
    NEWSLETTER_SUBSCRIBER_COLUMNS,
    NEWSLETTER_SUBSCRIBER_STATUS,
    type NewsletterSubscriber,
} from '../entities/newsletter-subscriber.entity';
import { ContactMessageRepository } from '../repositories/contact-message.repository';
import { NewsletterSubscriberRepository } from '../repositories/newsletter-subscriber.repository';
import {
    ImportResult,
    TRANSFER_KEY,
    TRANSFER_STRATEGY,
    exportOnlySection,
    fullSection,
    type ImportOptions,
    type ModuleTransferInterface,
    type TransferRow,
    type TransferSection,
} from '../../../core/transfer/module-transfer.interface';

const SECTION_NEWSLETTER_SUBSCRIBERS = 'newsletter-subscribers';
const SECTION_CONTACT_MESSAGES = 'contact-messages';

@Injectable()
export class ContactTransfer implements ModuleTransferInterface {
    constructor(
        private readonly subscribers: NewsletterSubscriberRepository,
        private readonly messages: ContactMessageRepository,
    ) {}

    sections(): TransferSection[] {
        return [fullSection(SECTION_NEWSLETTER_SUBSCRIBERS), exportOnlySection(SECTION_CONTACT_MESSAGES)];
    }

    async exportRows(section: string): Promise<TransferRow[]> {
        switch (section) {
            case SECTION_NEWSLETTER_SUBSCRIBERS:
                return (await this.subscribers.find({ order: { id: 'ASC' } })).map(toSubscriberRow);
            case SECTION_CONTACT_MESSAGES:
                return (await this.messages.find({ order: { id: 'ASC' } })).map(toMessageRow);
            default:
                throw new Error(`Unknown section [${section}].`);
        }
    }

    async importRows(section: string, rows: TransferRow[], options: ImportOptions): Promise<ImportResult> {
        if (section !== SECTION_NEWSLETTER_SUBSCRIBERS) {
            throw new Error(`Unknown section [${section}].`);
        }
        const result = ImportResult.empty();

        for (const [index, row] of rows.entries()) {
            const label = `${SECTION_NEWSLETTER_SUBSCRIBERS}[${index + 1}]`;
            const payload = row?.payload;
            if (!payload || typeof payload !== 'object') {
                result.recordFailed(`${label}: invalid_row`);
                continue;
            }
            const email = payload[NEWSLETTER_SUBSCRIBER_COLUMNS.EMAIL];
            if (typeof email !== 'string' || !isValidEmail(email)) {
                result.recordFailed(`${label}: The email field must be a valid email address.`);
                continue;
            }
            const locale = (payload[NEWSLETTER_SUBSCRIBER_COLUMNS.LOCALE] as string | null | undefined) ?? null;
            const status = (payload[NEWSLETTER_SUBSCRIBER_COLUMNS.STATUS] as string | undefined) ?? NEWSLETTER_SUBSCRIBER_STATUS.SUBSCRIBED;

            try {
                const existing = await this.subscribers.findOne({
                    where: { [NEWSLETTER_SUBSCRIBER_COLUMNS.EMAIL]: email },
                });

                if (options.dryRun) {
                    if (existing === null) result.recordCreated();
                    else if (options.strategy === TRANSFER_STRATEGY.SKIP) result.recordSkipped();
                    else result.recordUpdated();
                    continue;
                }

                if (existing !== null && options.strategy === TRANSFER_STRATEGY.SKIP) {
                    result.recordSkipped();
                    continue;
                }

                if (existing !== null) {
                    existing.locale = locale;
                    existing.status = status;
                    await this.subscribers.save(existing);
                    result.recordUpdated();
                } else {
                    await this.subscribers.save(
                        this.subscribers.create({ email, locale, status }),
                    );
                    result.recordCreated();
                }
            } catch (error) {
                result.recordFailed(`${label}: ${error instanceof Error && error.message !== '' ? error.message : 'import_failed'}`);
            }
        }

        return result;
    }
}

function toSubscriberRow(subscriber: NewsletterSubscriber): TransferRow {
    return {
        [TRANSFER_KEY.SOURCE_ID]: Number(subscriber.id),
        [TRANSFER_KEY.PAYLOAD]: {
            [NEWSLETTER_SUBSCRIBER_COLUMNS.EMAIL]: subscriber.email,
            [NEWSLETTER_SUBSCRIBER_COLUMNS.LOCALE]: subscriber.locale,
            [NEWSLETTER_SUBSCRIBER_COLUMNS.STATUS]: subscriber.status,
        },
    };
}

function toMessageRow(message: ContactMessage): TransferRow {
    return {
        [TRANSFER_KEY.SOURCE_ID]: Number(message.id),
        [TRANSFER_KEY.PAYLOAD]: {
            [CONTACT_MESSAGE_COLUMNS.NAME]: message.name,
            [CONTACT_MESSAGE_COLUMNS.EMAIL]: message.email,
            [CONTACT_MESSAGE_COLUMNS.PHONE]: message.phone,
            [CONTACT_MESSAGE_COLUMNS.SUBJECT]: message.subject,
            [CONTACT_MESSAGE_COLUMNS.CONTENT]: message.content,
            [CONTACT_MESSAGE_COLUMNS.STATUS]: message.status,
            [CONTACT_MESSAGE_COLUMNS.IP_ADDRESS]: message.ipAddress,
            [CONTACT_MESSAGE_COLUMNS.CREATED_AT]: message.createdAt instanceof Date ? message.createdAt.toISOString() : null,
        },
    };
}

function isValidEmail(value: string): boolean {
    return value.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
