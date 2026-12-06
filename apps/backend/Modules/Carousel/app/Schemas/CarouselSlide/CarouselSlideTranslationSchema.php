<?php

namespace Modules\Carousel\Schemas\CarouselSlide;

use Modules\Carousel\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class CarouselSlideTranslationSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'slide_translations';

    public const string SLIDE_ID = 'slide_id';

    public const string LANGUAGE_ID = 'language_id';

    public const string TITLE = 'title';

    public const string DESCRIPTION = 'description';

    public const string BUTTON_TEXT = 'button_text';

    public const string ALT_TEXT = 'alt_text';

    /** Response column carrying the language code. */
    public const string COL_LANGUAGE = 'language';

    /** Request key carrying the language code. */
    public const string REQ_LANGUAGE = 'language';
}
