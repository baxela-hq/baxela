<?php

namespace Modules\Builder\Http\Controllers\Admin\Template;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\Template\ShowTemplateAction;
use Modules\Builder\Transformers\Admin\Template\TemplateResource;

class ShowTemplateController extends Controller
{
    public function __construct(private readonly ShowTemplateAction $action) {}

    public function __invoke(string $id, Request $request): TemplateResource
    {
        return new TemplateResource($this->action->handle((int) $id));
    }
}
