<?php

namespace Modules\Core\Support\Layout\Exceptions;

use Modules\Core\Exceptions\BaseException;

class LayoutConflictException extends BaseException
{
    public function __construct(int $currentRevision)
    {
        parent::__construct('builder.layout.conflict', 409, [
            'revision' => $currentRevision,
        ]);
    }
}
