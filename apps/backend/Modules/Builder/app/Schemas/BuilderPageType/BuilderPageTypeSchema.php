<?php

namespace Modules\Builder\Schemas\BuilderPageType;

use Modules\Builder\Schemas\Module;

class BuilderPageTypeSchema
{
    public const string TABLE = Module::DB_PREFIX.'page_types';

    public const string TYPE = 'type';

    /** The page types a store can lay out (E3). */
    public const string TYPE_PRODUCT = 'product';

    public const string TYPE_CATEGORY = 'category';
}
