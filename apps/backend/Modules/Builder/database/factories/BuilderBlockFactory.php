<?php

namespace Modules\Builder\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Builder\Models\BuilderBlock;
use Modules\Builder\Schemas\BuilderBlock\BuilderBlockSchema;

/**
 * @extends Factory<BuilderBlock>
 */
class BuilderBlockFactory extends Factory
{
    protected $model = BuilderBlock::class;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            BuilderBlockSchema::DOCUMENT_ID => BuilderDocumentFactory::new(),
            BuilderBlockSchema::BLOCK_ID => 'block1',
            BuilderBlockSchema::BLOCK_TYPE => 'hero',
            BuilderBlockSchema::SCHEMA_VERSION => 1,
            BuilderBlockSchema::PROPS => '{"heading":"Hi"}',
            BuilderBlockSchema::POSITION => 0,
        ];
    }
}
