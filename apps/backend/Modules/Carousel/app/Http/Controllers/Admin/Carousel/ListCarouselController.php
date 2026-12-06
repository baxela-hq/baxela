<?php

namespace Modules\Carousel\Http\Controllers\Admin\Carousel;

use App\Http\Controllers\Controller;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Modules\Carousel\Actions\Admin\Carousel\ListCarouselAction;
use Modules\Carousel\Transformers\Admin\Carousel\CarouselResource;

class ListCarouselController extends Controller
{
    public function __construct(protected ListCarouselAction $action) {}

    public function __invoke(): AnonymousResourceCollection
    {
        return CarouselResource::collection($this->action->handle());
    }
}
