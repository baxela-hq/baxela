<?php

namespace Modules\Builder\Http\Controllers\Admin\Template;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\Template\ListTemplatesAction;
use Modules\Builder\Transformers\Admin\Template\TemplateResource;

class ListTemplatesController extends Controller
{
    public function __construct(private readonly ListTemplatesAction $action) {}

    public function __invoke(Request $request): JsonResponse
    {
        return TemplateResource::collection(collect($this->action->handle()))->response();
    }
}
