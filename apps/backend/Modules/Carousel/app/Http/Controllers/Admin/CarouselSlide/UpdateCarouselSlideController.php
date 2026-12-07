<?php

namespace Modules\Carousel\Http\Controllers\Admin\CarouselSlide;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Admin\CarouselSlide\UpdateCarouselSlideAction;
use Modules\Carousel\Http\Requests\Admin\CarouselSlide\CarouselSlideRequest;
use Modules\Carousel\Transformers\Admin\CarouselSlide\CarouselSlideResource;

class UpdateCarouselSlideController extends Controller
{
    public function __construct(protected UpdateCarouselSlideAction $action) {}

    public function __invoke(string $id, string $slideId, CarouselSlideRequest $request): CarouselSlideResource
    {
        return CarouselSlideResource::make($this->action->handle($id, $slideId, $request->validated()));
    }
}
