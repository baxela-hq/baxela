<?php

namespace Modules\Carousel\Exceptions;

use Modules\Carousel\Schemas\Module;
use Modules\Core\Exceptions\ErrorCodeInterface;

enum ErrorCodeEnum: string implements ErrorCodeInterface
{
    case CAROUSEL_CREATION_FAILED = Module::NAME_LOWER.'.carousel.creation_failed';

    case CAROUSEL_UPDATE_FAILED = Module::NAME_LOWER.'.carousel.update_failed';

    case CAROUSEL_DELETION_FAILED = Module::NAME_LOWER.'.carousel.deletion_failed';

    case SLIDE_CREATION_FAILED = Module::NAME_LOWER.'.slide.creation_failed';

    case SLIDE_UPDATE_FAILED = Module::NAME_LOWER.'.slide.update_failed';

    case SLIDE_DELETION_FAILED = Module::NAME_LOWER.'.slide.deletion_failed';

    case SLIDE_INVALID_IMAGE = Module::NAME_LOWER.'.slide.invalid_image';

    case SLIDE_REORDER_MISMATCH = Module::NAME_LOWER.'.slide.reorder_mismatch';
}
