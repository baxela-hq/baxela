<?php

namespace Modules\Carousel\Http\Controllers\Admin\CarouselSlide;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Admin\CarouselSlide\ReorderCarouselSlidesAction;
use Modules\Carousel\Http\Requests\Admin\CarouselSlide\ReorderCarouselSlidesRequest;
use Symfony\Component\HttpFoundation\Response;

class ReorderCarouselSlidesController extends Controller
{
    public function __construct(protected ReorderCarouselSlidesAction $action) {}

    public function __invoke(string $id, ReorderCarouselSlidesRequest $request): Response
    {
        $this->action->handle($id, $request->validated('slides'));

        return response()->noContent(Response::HTTP_NO_CONTENT);
    }
}
