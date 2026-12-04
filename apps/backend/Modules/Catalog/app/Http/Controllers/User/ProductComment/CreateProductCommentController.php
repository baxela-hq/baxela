<?php

namespace Modules\Catalog\Http\Controllers\User\ProductComment;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Catalog\Actions\User\ProductComment\CreateProductCommentAction;
use Modules\Catalog\Exceptions\ProductComment\CreationFailedException;
use Modules\Catalog\Exceptions\ProductComment\InvalidParentException;
use Modules\Catalog\Http\Requests\User\ProductComment\ProductCommentRequest;
use Modules\Catalog\Transformers\User\ProductComment\ProductCommentResource;
use Modules\Core\Support\ResolvesPublicLanguage;
use Symfony\Component\HttpFoundation\Response;

class CreateProductCommentController extends Controller
{
    use ResolvesPublicLanguage;

    public function __construct(protected CreateProductCommentAction $action) {}

    /**
     * @throws InvalidParentException|CreationFailedException
     */
    public function __invoke(string $id, ProductCommentRequest $request): JsonResponse
    {
        $languageId = $this->resolvePublicLanguageId($request)
            ?? throw new \RuntimeException('A default language must be configured before comments can be created.');

        return (new ProductCommentResource($this->action->handle($id, $request->validated(), $languageId)))
            ->response()->setStatusCode(Response::HTTP_CREATED);
    }
}
