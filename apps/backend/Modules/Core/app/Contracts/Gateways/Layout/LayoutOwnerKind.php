<?php

namespace Modules\Core\Contracts\Gateways\Layout;

enum LayoutOwnerKind: string
{
    case Page = 'page';
    case Template = 'template';
}
