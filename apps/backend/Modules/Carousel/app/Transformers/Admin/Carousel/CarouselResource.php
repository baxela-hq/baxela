<?php

namespace Modules\Carousel\Transformers\Admin\Carousel;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;

/** @mixin Carousel */
class CarouselResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     */
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            CarouselSchema::ID => $this->{CarouselSchema::ID},
            CarouselSchema::SLUG => $this->{CarouselSchema::SLUG},
            CarouselSchema::IS_ACTIVE => $this->{CarouselSchema::IS_ACTIVE},
            CarouselSchema::CREATED_AT => $this->{CarouselSchema::CREATED_AT},
            CarouselSchema::UPDATED_AT => $this->{CarouselSchema::UPDATED_AT},
            CarouselSchema::RES_TRANSLATIONS => CarouselTranslationResource::collection($this->whenLoaded(CarouselSchema::RES_TRANSLATIONS)),
        ];
    }
}
