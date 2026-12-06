<?php

namespace Modules\Carousel\Schemas\Carousel;

use Modules\Carousel\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class CarouselTranslationSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'carousel_translations';

    public const string CAROUSEL_ID = 'carousel_id';

    public const string LANGUAGE_ID = 'language_id';

    public const string TITLE = 'title';

    public const string DESCRIPTION = 'description';

    /** Response column carrying the language code. */
    public const string COL_LANGUAGE = 'language';

    /** Request key carrying the language code. */
    public const string REQ_LANGUAGE = 'language';
}
