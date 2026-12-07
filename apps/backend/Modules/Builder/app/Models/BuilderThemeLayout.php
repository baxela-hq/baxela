<?php

namespace Modules\Builder\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * One row per (store, theme, region) — the layout owner row for theme
 * composition. Created lazily on first edit or initialization; the id
 * is what builder_documents.owner_id points at. `initialized_at` is the
 * durable one-time marker: once set, the region is merchant-owned and
 * the initializer never runs again for it.
 *
 * @property int $id
 * @property int $tenant_id
 * @property string $theme
 * @property string $region
 * @property CarbonInterface|null $initialized_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
class BuilderThemeLayout extends Model
{
    use TenantScopedTrait;

    protected $table = BuilderThemeLayoutSchema::TABLE;

    protected $fillable = [
        BuilderThemeLayoutSchema::THEME,
        BuilderThemeLayoutSchema::REGION,
    ];

    protected function casts(): array
    {
        return [
            BuilderThemeLayoutSchema::THEME => 'string',
            BuilderThemeLayoutSchema::REGION => 'string',
            BuilderThemeLayoutSchema::INITIALIZED_AT => 'datetime',
        ];
    }

    /** The known regions; anything else is a 404. */
    public static function isKnownRegion(string $region): bool
    {
        return in_array($region, [
            BuilderThemeLayoutSchema::REGION_HEADER,
            BuilderThemeLayoutSchema::REGION_FOOTER,
            BuilderThemeLayoutSchema::REGION_HOME,
        ], true);
    }
}
