<?php

namespace Modules\Carousel\Transformers\Public\Carousel;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema as CTSchema;
use Modules\Carousel\Transformers\Public\CarouselSlide\CarouselSlideResource;
use Modules\Core\Support\PicksTranslation;
use Modules\Core\Support\ResolvesPublicLanguage;

/**
 * @mixin Carousel
 *
 * Titles localize by Accept-Language with fallback to the store default.
 * Slides are only included when the caller eager-loaded them: the public
 * list serves summaries, the show endpoint serves the full carousel.
 * `image_media_id` is deliberately absent — slides carry the
 * host-independent storage key in `image_url` (multi-tenancy §6.4), which
 * alone is sufficient for the storefront to resolve the image.
 */
class CarouselResource extends JsonResource
{
    use ResolvesPublicLanguage;

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $translation = $this->resource->translations
            ->firstWhere(CTSchema::LANGUAGE_ID, $this->resolvePublicLanguageId($request))
            ?? PicksTranslation::pick($this->resource->translations, $this->resolvePublicLanguageId($request));

        return [
            CarouselSchema::ID => $this->resource->{CarouselSchema::ID},
            CarouselSchema::SLUG => $this->resource->{CarouselSchema::SLUG},
            CarouselSchema::IS_ACTIVE => $this->resource->{CarouselSchema::IS_ACTIVE},
            CTSchema::TITLE => $translation?->{CTSchema::TITLE},
            CarouselSchema::RES_SLIDES => CarouselSlideResource::collection($this->whenLoaded(CarouselSchema::RES_SLIDES)),
        ];
    }
}
