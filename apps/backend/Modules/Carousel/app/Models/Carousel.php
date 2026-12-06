<?php

namespace Modules\Carousel\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Carousel\Database\Factories\CarouselFactory;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property string $slug
 * @property bool $is_active
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Collection<int, CarouselSlide> $slides
 * @property-read Collection<int, CarouselTranslation> $translations
 */
class Carousel extends Model
{
    /** @use HasFactory<CarouselFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = CarouselSchema::TABLE;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        CarouselSchema::SLUG,
        CarouselSchema::IS_ACTIVE,
    ];

    protected function casts(): array
    {
        return [
            CarouselSchema::IS_ACTIVE => 'boolean',
        ];
    }

    protected static function newFactory(): CarouselFactory
    {
        return CarouselFactory::new();
    }

    /** @return HasMany<CarouselTranslation, $this> */
    public function translations(): HasMany
    {
        return $this->hasMany(CarouselTranslation::class);
    }

    /** @return HasMany<CarouselSlide, $this> */
    public function slides(): HasMany
    {
        return $this->hasMany(CarouselSlide::class);
    }
}
