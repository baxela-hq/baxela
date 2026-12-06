<?php

namespace Modules\Content\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Content\Database\Factories\PageFactory;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageStatusEnum;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property PageStatusEnum $status
 * @property bool|null $is_home
 * @property int|null $image_media_id
 * @property string|null $image_url
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Collection<int, PageTranslation> $translations
 * @property-read Collection<int, PageSeoTranslation> $seo
 */
class Page extends Model
{
    /** @use HasFactory<PageFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = PageSchema::TABLE;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        PageSchema::STATUS,
        PageSchema::IS_HOME,
        PageSchema::IMAGE_MEDIA_ID,
        PageSchema::IMAGE_URL,
    ];

    protected function casts(): array
    {
        return [
            PageSchema::STATUS => PageStatusEnum::class,
            PageSchema::IS_HOME => 'boolean',
        ];
    }

    protected static function newFactory(): PageFactory
    {
        return PageFactory::new();
    }

    /** @return HasMany<PageTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(PageTranslation::class);
    }

    /** @return HasMany<PageSeoTranslation, $this> */
    public function seo(): HasMany
    {
        return $this->hasMany(PageSeoTranslation::class);
    }
}
