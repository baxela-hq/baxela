<?php

namespace Modules\Carousel\Transformers\Public\CarouselSlide;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema as CSTSchema;
use Modules\Core\Support\PicksTranslation;
use Modules\Core\Support\ResolvesPublicLanguage;

/**
 * @mixin CarouselSlide
 *
 * One localized banner: active slides only reach this resource (filtered
 * by the public action's scope), already ordered by position then id.
 * A slide is included even when its media file was later deleted — the
 * stored reference is data, not a liveness probe; the storefront decides
 * how to render a missing image.
 */
class CarouselSlideResource extends JsonResource
{
    use ResolvesPublicLanguage;

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $translation = $this->resource->translations
            ->firstWhere(CSTSchema::LANGUAGE_ID, $this->resolvePublicLanguageId($request))
            ?? PicksTranslation::pick($this->resource->translations, $this->resolvePublicLanguageId($request));

        return [
            CarouselSlideSchema::ID => $this->resource->{CarouselSlideSchema::ID},
            CarouselSlideSchema::POSITION => $this->resource->{CarouselSlideSchema::POSITION},
            CarouselSlideSchema::IMAGE_URL => $this->resource->{CarouselSlideSchema::IMAGE_URL},
            CarouselSlideSchema::URL => $this->resource->{CarouselSlideSchema::URL},
            CarouselSlideSchema::TARGET => $this->resource->{CarouselSlideSchema::TARGET},
            CSTSchema::TITLE => $translation?->{CSTSchema::TITLE},
            CSTSchema::DESCRIPTION => $translation?->{CSTSchema::DESCRIPTION},
            CSTSchema::BUTTON_TEXT => $translation?->{CSTSchema::BUTTON_TEXT},
            CSTSchema::ALT_TEXT => $translation?->{CSTSchema::ALT_TEXT},
        ];
    }
}
