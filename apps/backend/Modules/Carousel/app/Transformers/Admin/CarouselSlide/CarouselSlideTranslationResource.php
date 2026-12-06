<?php

namespace Modules\Carousel\Transformers\Admin\CarouselSlide;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Carousel\Models\CarouselSlideTranslation;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema;
use Modules\Core\Transformers\ResolvesLanguageCodesTrait;

/** @mixin CarouselSlideTranslation */
class CarouselSlideTranslationResource extends JsonResource
{
    use ResolvesLanguageCodesTrait;

    /**
     * Transform the resource into an array.
     */
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            CarouselSlideTranslationSchema::LANGUAGE_ID => $this->resource->{CarouselSlideTranslationSchema::LANGUAGE_ID},
            CarouselSlideTranslationSchema::COL_LANGUAGE => $this->languageCode($this->resource->{CarouselSlideTranslationSchema::LANGUAGE_ID}),
            CarouselSlideTranslationSchema::TITLE => $this->resource->{CarouselSlideTranslationSchema::TITLE},
            CarouselSlideTranslationSchema::DESCRIPTION => $this->resource->{CarouselSlideTranslationSchema::DESCRIPTION},
            CarouselSlideTranslationSchema::BUTTON_TEXT => $this->resource->{CarouselSlideTranslationSchema::BUTTON_TEXT},
            CarouselSlideTranslationSchema::ALT_TEXT => $this->resource->{CarouselSlideTranslationSchema::ALT_TEXT},
        ];
    }
}
