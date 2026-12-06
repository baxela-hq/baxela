<?php

namespace Modules\Builder\Schemas\BuilderTemplate;

enum BuilderTemplateStatusEnum: string
{
    case Draft = 'draft';
    case Published = 'published';
}
