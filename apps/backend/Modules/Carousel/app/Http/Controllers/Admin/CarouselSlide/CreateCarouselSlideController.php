<?php

namespace Modules\Carousel\Http\Controllers\Admin\CarouselSlide;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Admin\CarouselSlide\CreateCarouselSlideAction;
use Modules\Carousel\Http\Requests\Admin\CarouselSlide\CarouselSlideRequest;
use Modules\Carousel\Transformers\Admin\CarouselSlide\CarouselSlideResource;

class CreateCarouselSlideController extends Controller
{
    public function __construct(protected CreateCarouselSlideAction $action) {}

    public function __invoke(string $id, CarouselSlideRequest $request): CarouselSlideResource
    {
        return CarouselSlideResource::make($this->action->handle($id, $request->validated()));
    }
}
