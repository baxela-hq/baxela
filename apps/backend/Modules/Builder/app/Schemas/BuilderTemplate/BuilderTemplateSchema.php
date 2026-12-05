<?php

namespace Modules\Builder\Schemas\BuilderTemplate;

use Modules\Builder\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class BuilderTemplateSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'templates';

    public const string NAME = 'name';

    public const string STATUS = 'status';

    public const string THUMBNAIL_MEDIA_ID = 'thumbnail_media_id';
}
