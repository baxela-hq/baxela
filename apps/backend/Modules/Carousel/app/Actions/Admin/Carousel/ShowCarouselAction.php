<?php

namespace Modules\Carousel\Actions\Admin\Carousel;

use Illuminate\Database\Eloquent\Model;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;

class ShowCarouselAction extends AbstractCarouselAction
{
    public function handle(string $id): Model
    {
        return $this->model->query()->with(CarouselSchema::RES_TRANSLATIONS)->findOrFail($id);
    }
}
