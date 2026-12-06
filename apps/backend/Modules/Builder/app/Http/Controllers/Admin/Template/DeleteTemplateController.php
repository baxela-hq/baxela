<?php

namespace Modules\Builder\Http\Controllers\Admin\Template;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Modules\Builder\Actions\Admin\Template\DeleteTemplateAction;

class DeleteTemplateController extends Controller
{
    public function __construct(private readonly DeleteTemplateAction $action) {}

    public function __invoke(string $id, Request $request): Response
    {
        $this->action->handle((int) $id);

        return response()->noContent(Response::HTTP_NO_CONTENT);
    }
}
