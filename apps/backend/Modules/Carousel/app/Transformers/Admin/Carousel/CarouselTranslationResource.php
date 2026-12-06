<?php

namespace Modules\Carousel\Transformers\Admin\Carousel;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Carousel\Models\CarouselTranslation;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema;
use Modules\Core\Transformers\ResolvesLanguageCodesTrait;

/** @mixin CarouselTranslation */
class CarouselTranslationResource extends JsonResource
{
    use ResolvesLanguageCodesTrait;

    /**
     * Transform the resource into an array.
     */
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            CarouselTranslationSchema::LANGUAGE_ID => $this->resource->{CarouselTranslationSchema::LANGUAGE_ID},
            CarouselTranslationSchema::COL_LANGUAGE => $this->languageCode($this->resource->{CarouselTranslationSchema::LANGUAGE_ID}),
            CarouselTranslationSchema::TITLE => $this->resource->{CarouselTranslationSchema::TITLE},
            CarouselTranslationSchema::DESCRIPTION => $this->resource->{CarouselTranslationSchema::DESCRIPTION},
        ];
    }
}
