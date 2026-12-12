<?php

namespace Modules\Builder\Exceptions;

use Modules\Core\Exceptions\BaseException;

/**
 * Storefront edit-mode failures (Phase 3A). Ticket problems are
 * deliberately indistinguishable (invalid / expired / replayed /
 * wrong tenant all read the same) so the redeem surface is not an
 * oracle.
 */
class EditModeException extends BaseException
{
    public static function ticketInvalid(): self
    {
        return new self('builder.edit_mode.ticket_invalid', 401);
    }

    public static function unavailable(): self
    {
        return new self('builder.edit_mode.unavailable', 503);
    }
}
