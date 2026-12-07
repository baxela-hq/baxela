<?php

namespace Modules\Carousel\Schemas\CarouselSlide;

use Modules\Carousel\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class CarouselSlideSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'slides';

    public const string CAROUSEL_ID = 'carousel_id';

    public const string POSITION = 'position';

    public const string IS_ACTIVE = 'is_active';

    public const string IMAGE_MEDIA_ID = 'image_media_id';

    public const string IMAGE_URL = 'image_url';

    public const string URL = 'url';

    public const string TARGET = 'target';

    public const string RES_TRANSLATIONS = 'translations';
}
