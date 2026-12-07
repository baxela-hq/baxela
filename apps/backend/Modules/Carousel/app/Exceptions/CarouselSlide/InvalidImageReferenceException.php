<?php

namespace Modules\Carousel\Exceptions\CarouselSlide;

use Modules\Carousel\Exceptions\ErrorCodeEnum;
use Modules\Core\Exceptions\BaseException;
use Throwable;

class InvalidImageReferenceException extends BaseException
{
    /**
     * @param  array<string, mixed>  $meta
     */
    public function __construct(
        ?string $code = null,
        int $httpStatus = 422,
        array $meta = [],
        bool $isSafe = true,
        ?Throwable $previous = null
    ) {
        parent::__construct($code ?? ErrorCodeEnum::SLIDE_INVALID_IMAGE->value, $httpStatus, $meta, $isSafe, $previous);
    }
}
