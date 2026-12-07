<?php

namespace Modules\Carousel\Http\Controllers\Admin\CarouselSlide;

use App\Http\Controllers\Controller;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Modules\Carousel\Actions\Admin\CarouselSlide\ListCarouselSlideAction;
use Modules\Carousel\Transformers\Admin\CarouselSlide\CarouselSlideResource;

class ListCarouselSlideController extends Controller
{
    public function __construct(protected ListCarouselSlideAction $action) {}

    public function __invoke(string $id): AnonymousResourceCollection
    {
        return CarouselSlideResource::collection($this->action->handle($id));
    }
}
