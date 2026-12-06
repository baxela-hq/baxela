<?php

namespace Modules\Carousel\Http\Controllers\Admin\Carousel;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Admin\Carousel\CreateCarouselAction;
use Modules\Carousel\Http\Requests\Admin\Carousel\CarouselRequest;
use Modules\Carousel\Transformers\Admin\Carousel\CarouselResource;

class CreateCarouselController extends Controller
{
    public function __construct(protected CreateCarouselAction $action) {}

    public function __invoke(CarouselRequest $request): CarouselResource
    {
        return CarouselResource::make($this->action->handle($request->validated()));
    }
}
