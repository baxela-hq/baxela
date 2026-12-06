<?php

namespace Modules\Builder\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\Builder\Database\Factories\BuilderPageTypeFactory;
use Modules\Builder\Schemas\BuilderPageType\BuilderPageTypeSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * One row per (store, page type) — the layout owner row for E3's
 * product/category page-type layouts. Created lazily on first edit;
 * the id is what builder_documents.owner_id points at.
 *
 * @property int $id
 * @property int $tenant_id
 * @property string $type
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
class BuilderPageType extends Model
{
    use TenantScopedTrait;

    protected $table = BuilderPageTypeSchema::TABLE;

    protected $fillable = [
        BuilderPageTypeSchema::TYPE,
    ];

    protected function casts(): array
    {
        return [
            BuilderPageTypeSchema::TYPE => 'string',
        ];
    }

    /** The known page types (E3); anything else is a 404. */
    public static function isKnownType(string $type): bool
    {
        return in_array($type, [
            BuilderPageTypeSchema::TYPE_PRODUCT,
            BuilderPageTypeSchema::TYPE_CATEGORY,
        ], true);
    }
}
