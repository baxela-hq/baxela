<?php

namespace Modules\Builder\Http\Controllers\Admin\Theme;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Support\Themes\ThemeRegistry;

/**
 * The builder's Themes landing payload: the theme registry (value/type/
 * label per theme) plus the store's active languages, so the themes
 * page can offer region links per language without a second round trip.
 * Only block themes carry editable regions — the payload marks each.
 */
class ListThemesController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $languages = app(CoreGatewayInterface::class)
            ->getActiveLanguages()
            ->map(fn ($language) => [
                'code' => $language->code,
                'name' => $language->name,
                'is_default' => (bool) $language->is_default,
            ])
            ->values();

        return response()->json([
            'data' => [
                'themes' => array_values(ThemeRegistry::all()),
                'languages' => $languages,
            ],
        ]);
    }
}
