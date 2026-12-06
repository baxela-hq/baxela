<?php

namespace Modules\Content\Schemas\Page;

use Modules\Content\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class PageSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'pages';

    public const string STATUS = 'status';

    public const string IS_HOME = 'is_home';

    public const string IMAGE_MEDIA_ID = 'image_media_id';

    public const string IMAGE_URL = 'image_url';

    public const string RES_TRANSLATIONS = 'translations';

    public const string RES_SEO = 'seo';
}
