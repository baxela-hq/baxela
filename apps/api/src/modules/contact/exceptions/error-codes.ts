// Port of Modules\Contact\Exceptions\ErrorCodeEnum (module.entity.failure
// dotted codes).
export const CONTACT_ERROR_CODES = {
    MESSAGE_CREATION_FAILED: 'contact.message.creation_failed',
    MESSAGE_STATUS_UPDATE_FAILED: 'contact.message.status_update_failed',
    MESSAGE_DELETION_FAILED: 'contact.message.deletion_failed',
} as const;

export type ContactErrorCode = (typeof CONTACT_ERROR_CODES)[keyof typeof CONTACT_ERROR_CODES];
