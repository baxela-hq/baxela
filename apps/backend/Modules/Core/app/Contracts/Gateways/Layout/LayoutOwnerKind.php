<?php

namespace Modules\Core\Contracts\Gateways\Layout;

enum LayoutOwnerKind: string
{
    case Page = 'page';
    case Template = 'template';

    // E3: a store's per-type layout owner (product/category page types).
    case PageType = 'page_type';

    // Theme composition: a block theme's per-region layout owner
    // (header/footer/home), language-scoped like a page type.
    case ThemeLayout = 'theme_layout';
}
