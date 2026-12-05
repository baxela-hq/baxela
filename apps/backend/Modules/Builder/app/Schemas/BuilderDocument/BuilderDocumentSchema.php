<?php

namespace Modules\Builder\Schemas\BuilderDocument;

use Modules\Builder\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class BuilderDocumentSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'documents';

    public const string OWNER_TYPE = 'owner_type';

    public const string OWNER_ID = 'owner_id';

    public const string LANGUAGE_ID = 'language_id';

    public const string REVISION = 'revision';
}
