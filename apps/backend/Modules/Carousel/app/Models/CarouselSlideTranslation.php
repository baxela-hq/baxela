<?php

namespace Modules\Carousel\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Carousel\Database\Factories\CarouselSlideTranslationFactory;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema;
use Modules\Core\Models\Traits\TenantScopedTrait;

/**
 * @property int $id
 * @property int $slide_id
 * @property int $language_id
 * @property string $title
 * @property string|null $description
 * @property string|null $button_text
 * @property string|null $alt_text
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read CarouselSlide $slide
 */
class CarouselSlideTranslation extends Model
{
    /** @use HasFactory<CarouselSlideTranslationFactory> */
    use HasFactory;

    use TenantScopedTrait;

    protected $table = CarouselSlideTranslationSchema::TABLE;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        CarouselSlideTranslationSchema::SLIDE_ID,
        CarouselSlideTranslationSchema::LANGUAGE_ID,
        CarouselSlideTranslationSchema::TITLE,
        CarouselSlideTranslationSchema::DESCRIPTION,
        CarouselSlideTranslationSchema::BUTTON_TEXT,
        CarouselSlideTranslationSchema::ALT_TEXT,
    ];

    protected static function newFactory(): CarouselSlideTranslationFactory
    {
        return CarouselSlideTranslationFactory::new();
    }

    /** @return BelongsTo<CarouselSlide, $this> */
    public function slide(): BelongsTo
    {
        return $this->belongsTo(CarouselSlide::class, CarouselSlideTranslationSchema::SLIDE_ID);
    }
}
