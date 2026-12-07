<?php

namespace Modules\Carousel\Http\Controllers\Public\Carousel;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Public\Carousel\ShowCarouselAction;
use Modules\Carousel\Transformers\Public\Carousel\CarouselResource;

class ShowCarouselController extends Controller
{
    public function __construct(protected ShowCarouselAction $action) {}

    public function __invoke(string $slug): CarouselResource
    {
        return CarouselResource::make($this->action->handle($slug));
    }
}
