<?php

namespace Modules\Carousel\Exceptions\Carousel;

use Modules\Carousel\Exceptions\ErrorCodeEnum;
use Modules\Core\Exceptions\BaseException;
use Throwable;

class CreationFailedException extends BaseException
{
    /**
     * @param  array<string, mixed>  $meta
     */
    public function __construct(
        ?string $code = null,
        int $httpStatus = 400,
        array $meta = [],
        bool $isSafe = true,
        ?Throwable $previous = null
    ) {
        parent::__construct($code ?? ErrorCodeEnum::CAROUSEL_CREATION_FAILED->value, $httpStatus, $meta, $isSafe, $previous);
    }
}
