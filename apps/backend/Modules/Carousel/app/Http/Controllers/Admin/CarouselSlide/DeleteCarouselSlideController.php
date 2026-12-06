<?php

namespace Modules\Carousel\Http\Controllers\Admin\CarouselSlide;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Admin\CarouselSlide\DeleteCarouselSlideAction;
use Symfony\Component\HttpFoundation\Response;

class DeleteCarouselSlideController extends Controller
{
    public function __construct(protected DeleteCarouselSlideAction $action) {}

    public function __invoke(string $id, string $slideId): Response
    {
        $this->action->handle($id, $slideId);

        return response()->noContent(Response::HTTP_NO_CONTENT);
    }
}
