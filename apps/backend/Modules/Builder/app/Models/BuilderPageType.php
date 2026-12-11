<?php

namespace Modules\Builder\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Modules\Builder\Schemas\BuilderPageType\BuilderPageTypeSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;
use Modules\Core\Support\SitePages\SitePageRegistry;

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
        return in_array($type, self::knownTypes(), true);
    }

    /**
     * The accepted page-type set, generated from the site-page catalog:
     * the full-replacement types (product, category) plus, for each
     * semi-editable page, one document per zone (`{key}:{zone}`) and
     * the labels document (`{key}:labels`).
     *
     * @return list<string>
     */
    public static function knownTypes(): array
    {
        $types = [];

        foreach (SitePageRegistry::all() as $key => $page) {
            if ($page['capability'] === 'semi') {
                foreach ($page['zones'] ?? [] as $zone) {
                    $types[] = $key.':'.$zone;
                }
                $types[] = $key.':labels';
            } elseif ($key === BuilderPageTypeSchema::TYPE_PRODUCT || $key === BuilderPageTypeSchema::TYPE_CATEGORY) {
                $types[] = $key;
            }
        }

        return $types;
    }
}
