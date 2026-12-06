<?php

namespace Modules\Builder\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Modules\Builder\Database\Factories\BuilderTemplateFactory;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property int $tenant_id
 * @property string $name
 * @property BuilderTemplateStatusEnum $status
 * @property int|null $thumbnail_media_id
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 */
class BuilderTemplate extends Model
{
    /** @use HasFactory<BuilderTemplateFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = BuilderTemplateSchema::TABLE;

    protected $fillable = [
        BuilderTemplateSchema::NAME,
        BuilderTemplateSchema::STATUS,
        BuilderTemplateSchema::THUMBNAIL_MEDIA_ID,
    ];

    protected function casts(): array
    {
        return [
            BuilderTemplateSchema::STATUS => BuilderTemplateStatusEnum::class,
        ];
    }

    protected static function newFactory(): BuilderTemplateFactory
    {
        return BuilderTemplateFactory::new();
    }
}
