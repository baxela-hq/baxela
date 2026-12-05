<?php

namespace Modules\Builder\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Builder\Database\Factories\BuilderBlockFactory;
use Modules\Builder\Schemas\BuilderBlock\BuilderBlockSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property int $tenant_id
 * @property int $document_id
 * @property string $block_id
 * @property string $block_type
 * @property int $schema_version
 * @property string $props JSON text — no cast (plan §4.5)
 * @property int $position
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
class BuilderBlock extends Model
{
    /** @use HasFactory<BuilderBlockFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = BuilderBlockSchema::TABLE;

    protected $fillable = [
        BuilderBlockSchema::DOCUMENT_ID,
        BuilderBlockSchema::BLOCK_ID,
        BuilderBlockSchema::BLOCK_TYPE,
        BuilderBlockSchema::SCHEMA_VERSION,
        BuilderBlockSchema::PROPS,
        BuilderBlockSchema::POSITION,
    ];

    // Deliberately no cast for props: it is stored and read as JSON
    // text so {} and [] keep their types (plan §4.5, test J15).

    protected static function newFactory(): BuilderBlockFactory
    {
        return BuilderBlockFactory::new();
    }

    /** @return BelongsTo<BuilderDocument, $this> */
    public function document(): BelongsTo
    {
        return $this->belongsTo(BuilderDocument::class);
    }
}
