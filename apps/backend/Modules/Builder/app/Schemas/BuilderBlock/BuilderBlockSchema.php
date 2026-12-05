<?php

namespace Modules\Builder\Schemas\BuilderBlock;

use Modules\Builder\Schemas\Module;
use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;

class BuilderBlockSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'blocks';

    public const string DOCUMENT_ID = 'document_id';

    public const string BLOCK_ID = 'block_id';

    public const string BLOCK_TYPE = 'block_type';

    public const string SCHEMA_VERSION = 'schema_version';

    public const string PROPS = 'props';

    public const string POSITION = 'position';
}
