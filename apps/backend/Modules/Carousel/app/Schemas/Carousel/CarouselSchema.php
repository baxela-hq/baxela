<?php

namespace Modules\Carousel\Schemas\Carousel;

use Modules\Carousel\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class CarouselSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'carousels';

    public const string SLUG = 'slug';

    public const string IS_ACTIVE = 'is_active';

    public const string RES_TRANSLATIONS = 'translations';

    public const string RES_SLIDES = 'slides';
}
