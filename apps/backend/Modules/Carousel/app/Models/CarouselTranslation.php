<?php

namespace Modules\Carousel\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Carousel\Database\Factories\CarouselTranslationFactory;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property int $carousel_id
 * @property int $language_id
 * @property string $title
 * @property string|null $description
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Carousel $carousel
 */
class CarouselTranslation extends Model
{
    /** @use HasFactory<CarouselTranslationFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = CarouselTranslationSchema::TABLE;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        CarouselTranslationSchema::CAROUSEL_ID,
        CarouselTranslationSchema::LANGUAGE_ID,
        CarouselTranslationSchema::TITLE,
        CarouselTranslationSchema::DESCRIPTION,
    ];

    protected static function newFactory(): CarouselTranslationFactory
    {
        return CarouselTranslationFactory::new();
    }

    /** @return BelongsTo<Carousel, $this> */
    public function carousel(): BelongsTo
    {
        return $this->belongsTo(Carousel::class);
    }
}
