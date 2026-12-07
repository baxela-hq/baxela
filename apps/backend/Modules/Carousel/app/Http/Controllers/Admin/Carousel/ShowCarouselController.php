<?php

namespace Modules\Carousel\Http\Controllers\Admin\Carousel;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Carousel\Actions\Admin\Carousel\ShowCarouselAction;
use Modules\Carousel\Transformers\Admin\Carousel\CarouselResource;

class ShowCarouselController extends Controller
{
    public function __construct(protected ShowCarouselAction $action) {}

    public function __invoke(string $id, Request $request): CarouselResource
    {
        return CarouselResource::make($this->action->handle($id));
    }
}
