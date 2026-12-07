<?php

namespace Modules\Setting\Http\Controllers\Admin\Setting;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Core\Support\Themes\ThemeRegistry;

/**
 * The storefront theme registry — value/type/label per theme, from the
 * canonical contracts/themes.json projection. The admin's theme picker
 * renders from this list instead of a hand-maintained copy.
 */
class ShowThemeRegistryController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json([
            'data' => array_values(ThemeRegistry::all()),
        ]);
    }
}
