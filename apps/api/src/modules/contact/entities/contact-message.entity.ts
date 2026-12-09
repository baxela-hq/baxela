// Port of Modules\Contact\Schemas\ContactMessage\ContactMessageSchema
// (columns) + ContactMessageStatusEnum (values). ADR-013: the column const
// object is colocated with the entity; the table is store-owned (tenant_id
// immutability trigger via TenantTableInventory).
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../../core/entities/base.entity';
import { PK_AND_TIMESTAMPS, TENANT_COLUMN } from '../../../core/entities/columns';

export const CONTACT_MESSAGE_STATUS = {
    UNREAD: 'unread',
    READ: 'read',
    REPLIED: 'replied',
    ARCHIVED: 'archived',
} as const;

export const CONTACT_MESSAGE_STATUSES = Object.values(CONTACT_MESSAGE_STATUS);
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUS)[keyof typeof CONTACT_MESSAGE_STATUS];

export const CONTACT_MESSAGE_COLUMNS = {
    TABLE: 'contact_messages',
    ...PK_AND_TIMESTAMPS,
    ...TENANT_COLUMN,
    NAME: 'name',
    EMAIL: 'email',
    PHONE: 'phone',
    SUBJECT: 'subject',
    CONTENT: 'content',
    STATUS: 'status',
    IP_ADDRESS: 'ip_address',
} as const;

@Entity(CONTACT_MESSAGE_COLUMNS.TABLE)
export class ContactMessage extends BaseEntity {
    @Column({ name: TENANT_COLUMN.TENANT_ID, type: 'bigint' })
    declare tenantId: number;

    @Column({ type: 'varchar', length: 255 })
    declare name: string;

    @Column({ type: 'varchar', length: 255 })
    declare email: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    declare phone: string | null;

    @Column({ type: 'varchar', length: 255 })
    declare subject: string;

    @Column({ type: 'text' })
    declare content: string;

    @Column({ type: 'varchar', length: 255, default: CONTACT_MESSAGE_STATUS.UNREAD })
    declare status: string;

    @Column({ name: CONTACT_MESSAGE_COLUMNS.IP_ADDRESS, type: 'varchar', length: 45, nullable: true })
    declare ipAddress: string | null;
}
