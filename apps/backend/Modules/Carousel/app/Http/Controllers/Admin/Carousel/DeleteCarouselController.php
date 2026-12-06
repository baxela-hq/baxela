<?php

namespace Modules\Carousel\Http\Controllers\Admin\Carousel;

use App\Http\Controllers\Controller;
use Modules\Carousel\Actions\Admin\Carousel\DeleteCarouselAction;
use Symfony\Component\HttpFoundation\Response;

class DeleteCarouselController extends Controller
{
    public function __construct(protected DeleteCarouselAction $action) {}

    public function __invoke(string $id): Response
    {
        $this->action->handle($id);

        return response()->noContent(Response::HTTP_NO_CONTENT);
    }
}
