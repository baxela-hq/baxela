<?php

namespace Modules\Builder\Http\Controllers\Admin\ThemeLayout;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Modules\Builder\Actions\Admin\ThemeLayout\ShowThemeLayoutAction;
use Modules\Builder\Transformers\Admin\ThemeLayout\ThemeLayoutResource;

/**
 * Theme composition: the editor's GET for a theme region — the page
 * layout's {revision, layout, media} plus the explicit document state.
 */
class ShowThemeLayoutController extends Controller
{
    public function __construct(private readonly ShowThemeLayoutAction $action) {}

    public function __invoke(string $theme, string $region, string $language, Request $request): ThemeLayoutResource
    {
        return new ThemeLayoutResource($this->action->handle($theme, $region, $language));
    }
}
