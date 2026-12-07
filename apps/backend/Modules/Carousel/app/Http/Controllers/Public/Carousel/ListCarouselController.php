<?php

namespace Modules\Carousel\Http\Controllers\Public\Carousel;

use App\Http\Controllers\Controller;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Modules\Carousel\Actions\Public\Carousel\ListCarouselAction;
use Modules\Carousel\Transformers\Public\Carousel\CarouselResource;

class ListCarouselController extends Controller
{
    public function __construct(protected ListCarouselAction $action) {}

    public function __invoke(): AnonymousResourceCollection
    {
        return CarouselResource::collection($this->action->handle(request()));
    }
}
