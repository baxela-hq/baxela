<?php

namespace Modules\Builder\Http\Controllers\Public\ThemeLayout;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Builder\Actions\Admin\ThemeLayout\ShowThemeLayoutAction;
use Modules\Builder\Transformers\Admin\ThemeLayout\ThemeLayoutResource;

/**
 * Theme composition: the storefront's layout source for a theme
 * region — the same {revision, layout, media} envelope as the admin
 * side plus the explicit document state (the storefront ignores the
 * revision). Public audience: the store resolves from the request
 * host, exactly like the other public binding sources.
 */
class ShowPublicThemeLayoutController extends Controller
{
    public function __construct(private readonly ShowThemeLayoutAction $action) {}

    public function __invoke(string $theme, string $region, string $language): ThemeLayoutResource
    {
        return new ThemeLayoutResource($this->action->handle($theme, $region, $language));
    }
}
