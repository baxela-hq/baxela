<?php

namespace Modules\Builder\Http\Controllers\Public\PageType;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Builder\Actions\Admin\PageType\ShowPageTypeLayoutAction;

/**
 * E3: the storefront's layout source for a page type — the same
 * {revision, layout, media} envelope as the admin side (the storefront
 * ignores revision). Public audience: the store resolves from the
 * request host, exactly like the other public binding sources.
 */
class ShowPublicPageTypeLayoutController extends Controller
{
    public function __construct(private readonly ShowPageTypeLayoutAction $action) {}

    public function __invoke(string $type, string $language): JsonResponse
    {
        $payload = $this->action->handle($type, $language);

        return response()->json([
            'data' => [
                'revision' => $payload['revision'],
                'state' => $payload['state'],
                'layout' => $payload['layout']?->root,
                'media' => (object) $payload['media'],
            ],
        ]);
    }
}
