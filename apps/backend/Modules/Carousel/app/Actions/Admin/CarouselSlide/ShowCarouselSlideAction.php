<?php

namespace Modules\Carousel\Actions\Admin\CarouselSlide;

use Illuminate\Database\Eloquent\Model;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;

class ShowCarouselSlideAction extends AbstractCarouselSlideAction
{
    public function handle(string $carouselId, string $slideId): Model
    {
        return $this->model->query()
            ->where(CarouselSlideSchema::CAROUSEL_ID, $carouselId)
            ->with(CarouselSlideSchema::RES_TRANSLATIONS)
            ->findOrFail($slideId);
    }
}
