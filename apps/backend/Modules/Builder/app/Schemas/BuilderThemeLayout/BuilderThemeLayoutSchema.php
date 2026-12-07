<?php

namespace Modules\Builder\Schemas\BuilderThemeLayout;

use Modules\Builder\Schemas\Module;

class BuilderThemeLayoutSchema
{
    public const string TABLE = Module::DB_PREFIX.'theme_layouts';

    public const string THEME = 'theme';

    public const string REGION = 'region';

    /** One-time initialization marker (theme composition): set when the
     * region's default composition is seeded or an existing document is
     * adopted — never reseeded afterwards, whatever happens to the
     * documents themselves. */
    public const string INITIALIZED_AT = 'initialized_at';

    public const string REGION_HEADER = 'header';

    public const string REGION_FOOTER = 'footer';

    public const string REGION_HOME = 'home';
}
