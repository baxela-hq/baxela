<?php

namespace Modules\Builder\Actions\Admin\Template;

use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Core\Exceptions\BaseException;

abstract class AbstractTemplateAction
{
    protected static function normalizeName(string $name): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', trim($name)));
    }

    protected function assertNameAvailable(string $normalizedName, ?int $exceptId = null): void
    {
        $query = BuilderTemplate::query()->where(BuilderTemplateSchema::NAME, $normalizedName);
        if ($exceptId !== null) {
            $query->whereKeyNot($exceptId);
        }
        if ($query->exists()) {
            throw new BaseException('builder.layout.template_name_taken', 422);
        }
    }

    protected function assertTemplateCapacity(): void
    {
        $max = (int) config('builder.max_templates', 200);
        if (BuilderTemplate::query()->count() >= $max) {
            throw new BaseException('builder.layout.template_limit', 422);
        }
    }
}
