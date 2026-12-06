<?php

namespace Modules\Carousel\Http\Controllers\Admin\Carousel;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Admin\Carousel\UpdateCarouselAction;
use Modules\Carousel\Http\Requests\Admin\Carousel\CarouselRequest;
use Modules\Carousel\Transformers\Admin\Carousel\CarouselResource;

class UpdateCarouselController extends Controller
{
    public function __construct(protected UpdateCarouselAction $action) {}

    public function __invoke(string $id, CarouselRequest $request): CarouselResource
    {
        return CarouselResource::make($this->action->handle($id, $request->validated()));
    }
}
