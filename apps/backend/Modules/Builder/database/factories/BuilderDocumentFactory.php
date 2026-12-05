<?php

namespace Modules\Builder\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Builder\Models\BuilderDocument;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwnerKind;

/**
 * @extends Factory<BuilderDocument>
 */
class BuilderDocumentFactory extends Factory
{
    protected $model = BuilderDocument::class;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            BuilderDocumentSchema::OWNER_TYPE => LayoutOwnerKind::Template,
            BuilderDocumentSchema::OWNER_ID => 1,
            BuilderDocumentSchema::LANGUAGE_ID => null,
            BuilderDocumentSchema::REVISION => 1,
        ];
    }
}
