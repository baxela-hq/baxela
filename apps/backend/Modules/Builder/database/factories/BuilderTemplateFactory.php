<?php

namespace Modules\Builder\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;

/**
 * @extends Factory<BuilderTemplate>
 */
class BuilderTemplateFactory extends Factory
{
    protected $model = BuilderTemplate::class;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            BuilderTemplateSchema::NAME => fake()->unique()->word(),
            BuilderTemplateSchema::STATUS => BuilderTemplateStatusEnum::Published,
            BuilderTemplateSchema::THUMBNAIL_MEDIA_ID => null,
        ];
    }
}
