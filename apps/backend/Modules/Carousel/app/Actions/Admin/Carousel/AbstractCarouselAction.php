<?php

namespace Modules\Carousel\Actions\Admin\Carousel;

use Modules\Carousel\Models\Carousel;

abstract class AbstractCarouselAction
{
    public function __construct(protected Carousel $model) {}
}
