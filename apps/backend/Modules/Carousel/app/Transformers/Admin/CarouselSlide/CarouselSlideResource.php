<?php

namespace Modules\Carousel\Transformers\Admin\CarouselSlide;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;

/** @mixin CarouselSlide */
class CarouselSlideResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     */
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            CarouselSlideSchema::ID => $this->{CarouselSlideSchema::ID},
            CarouselSlideSchema::CAROUSEL_ID => $this->{CarouselSlideSchema::CAROUSEL_ID},
            CarouselSlideSchema::POSITION => $this->{CarouselSlideSchema::POSITION},
            CarouselSlideSchema::IS_ACTIVE => $this->{CarouselSlideSchema::IS_ACTIVE},
            CarouselSlideSchema::IMAGE_MEDIA_ID => $this->{CarouselSlideSchema::IMAGE_MEDIA_ID},
            CarouselSlideSchema::IMAGE_URL => $this->{CarouselSlideSchema::IMAGE_URL},
            CarouselSlideSchema::URL => $this->{CarouselSlideSchema::URL},
            CarouselSlideSchema::TARGET => $this->{CarouselSlideSchema::TARGET},
            CarouselSlideSchema::CREATED_AT => $this->{CarouselSlideSchema::CREATED_AT},
            CarouselSlideSchema::UPDATED_AT => $this->{CarouselSlideSchema::UPDATED_AT},
            CarouselSlideSchema::RES_TRANSLATIONS => CarouselSlideTranslationResource::collection($this->whenLoaded(CarouselSlideSchema::RES_TRANSLATIONS)),
        ];
    }
}
