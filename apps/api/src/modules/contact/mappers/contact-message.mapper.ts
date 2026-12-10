// Port of Admin\ContactMessage\ContactMessageResource, field order included.
import type { ContactMessage } from '../entities/contact-message.entity';

export interface AdminContactMessageResponse {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    subject: string;
    content: string;
    status: string;
    ip_address: string | null;
    created_at: Date | null;
    updated_at: Date | null;
}

export function toAdminContactMessage(message: ContactMessage): AdminContactMessageResponse {
    return {
        id: message.id,
        name: message.name,
        email: message.email,
        phone: message.phone,
        subject: message.subject,
        content: message.content,
        status: message.status,
        ip_address: message.ipAddress,
        created_at: message.createdAt,
        updated_at: message.updatedAt,
    };
}

// Port of Public\ContactMessage\ContactMessageResource — only non-sensitive
// fields for unauthenticated submitters.
export interface PublicContactMessageResponse {
    id: string;
    status: string;
    created_at: Date | null;
}

export function toPublicContactMessage(message: ContactMessage): PublicContactMessageResponse {
    return {
        id: message.id,
        status: message.status,
        created_at: message.createdAt,
    };
}
