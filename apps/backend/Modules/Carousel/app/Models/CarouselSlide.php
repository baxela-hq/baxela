<?php

namespace Modules\Carousel\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Carousel\Database\Factories\CarouselSlideFactory;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTargetEnum;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property int $carousel_id
 * @property int|null $position
 * @property bool $is_active
 * @property int $image_media_id
 * @property string $image_url
 * @property string|null $url
 * @property CarouselSlideTargetEnum|null $target
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Carousel $carousel
 * @property-read Collection<int, CarouselSlideTranslation> $translations
 */
class CarouselSlide extends Model
{
    /** @use HasFactory<CarouselSlideFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = CarouselSlideSchema::TABLE;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        CarouselSlideSchema::CAROUSEL_ID,
        CarouselSlideSchema::POSITION,
        CarouselSlideSchema::IS_ACTIVE,
        CarouselSlideSchema::IMAGE_MEDIA_ID,
        CarouselSlideSchema::IMAGE_URL,
        CarouselSlideSchema::URL,
        CarouselSlideSchema::TARGET,
    ];

    protected function casts(): array
    {
        return [
            CarouselSlideSchema::IS_ACTIVE => 'boolean',
            CarouselSlideSchema::TARGET => CarouselSlideTargetEnum::class,
        ];
    }

    protected static function newFactory(): CarouselSlideFactory
    {
        return CarouselSlideFactory::new();
    }

    /** @return BelongsTo<Carousel, $this> */
    public function carousel(): BelongsTo
    {
        return $this->belongsTo(Carousel::class);
    }

    /** @return HasMany<CarouselSlideTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(CarouselSlideTranslation::class, CarouselSlideTranslationSchema::SLIDE_ID);
    }
}
