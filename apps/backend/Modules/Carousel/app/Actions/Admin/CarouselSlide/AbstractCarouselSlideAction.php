<?php

namespace Modules\Carousel\Actions\Admin\CarouselSlide;

use Modules\Carousel\Models\CarouselSlide;

abstract class AbstractCarouselSlideAction
{
    public function __construct(protected CarouselSlide $model) {}
}
