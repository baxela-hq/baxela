// Port of Modules\Contact\lang\en\errors.php. Registration mirrors
// Core\ExceptionHelper message resolution (module::errors.* by first dot).
import { registerErrorCatalog } from '../../../../core/errors/i18n/messages';

export const CONTACT_ERRORS = {
    message: {
        creation_failed: 'Contact message submission failed',
        status_update_failed: 'Contact message status update failed',
        deletion_failed: 'Contact message deletion failed',
    },
};

registerErrorCatalog('contact', CONTACT_ERRORS);
