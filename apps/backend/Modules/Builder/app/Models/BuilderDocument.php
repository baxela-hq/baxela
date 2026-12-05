<?php

namespace Modules\Builder\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Builder\Database\Factories\BuilderDocumentFactory;
use Modules\Builder\Schemas\BuilderBlock\BuilderBlockSchema;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwnerKind;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property int $tenant_id
 * @property LayoutOwnerKind $owner_type
 * @property int $owner_id
 * @property int|null $language_id
 * @property int $revision
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Collection<int, BuilderBlock> $blocks
 */
class BuilderDocument extends Model
{
    /** @use HasFactory<BuilderDocumentFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = BuilderDocumentSchema::TABLE;

    protected $fillable = [
        BuilderDocumentSchema::OWNER_TYPE,
        BuilderDocumentSchema::OWNER_ID,
        BuilderDocumentSchema::LANGUAGE_ID,
        BuilderDocumentSchema::REVISION,
    ];

    protected function casts(): array
    {
        return [
            BuilderDocumentSchema::OWNER_TYPE => LayoutOwnerKind::class,
            BuilderDocumentSchema::REVISION => 'integer',
        ];
    }

    protected static function newFactory(): BuilderDocumentFactory
    {
        return BuilderDocumentFactory::new();
    }

    /** @return HasMany<BuilderBlock, $this> */
    public function blocks(): HasMany
    {
        return $this->hasMany(BuilderBlock::class, BuilderBlockSchema::DOCUMENT_ID);
    }
}
