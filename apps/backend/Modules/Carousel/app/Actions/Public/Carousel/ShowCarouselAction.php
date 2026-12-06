<?php

namespace Modules\Carousel\Actions\Public\Carousel;

use Illuminate\Database\Eloquent\Model;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;

class ShowCarouselAction extends AbstractCarouselAction
{
    public function handle(string $slug): Model
    {
        return $this->scope()
            ->where(CarouselSchema::SLUG, $slug)
            ->firstOrFail();
    }
}
