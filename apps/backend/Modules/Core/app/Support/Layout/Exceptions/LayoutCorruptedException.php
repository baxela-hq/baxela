<?php

namespace Modules\Core\Support\Layout\Exceptions;

use Modules\Core\Exceptions\BaseException;
use Throwable;

/** A stored layout row does not decode or does not validate (plan §4.5). */
class LayoutCorruptedException extends BaseException
{
    public function __construct(?Throwable $previous = null)
    {
        parent::__construct('builder.layout.corrupted', 500, [], false, $previous);
    }
}
