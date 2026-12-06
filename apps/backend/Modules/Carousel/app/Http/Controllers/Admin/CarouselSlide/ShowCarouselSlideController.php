<?php

namespace Modules\Carousel\Http\Controllers\Admin\CarouselSlide;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Carousel\Actions\Admin\CarouselSlide\ShowCarouselSlideAction;
use Modules\Carousel\Transformers\Admin\CarouselSlide\CarouselSlideResource;

class ShowCarouselSlideController extends Controller
{
    public function __construct(protected ShowCarouselSlideAction $action) {}

    public function __invoke(string $id, string $slideId, Request $request): CarouselSlideResource
    {
        return CarouselSlideResource::make($this->action->handle($id, $slideId));
    }
}
