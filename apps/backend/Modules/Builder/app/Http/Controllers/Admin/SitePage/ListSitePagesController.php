<?php

namespace Modules\Builder\Http\Controllers\Admin\SitePage;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Support\SitePages\SitePageRegistry;
use Modules\Core\Support\Themes\ThemeRegistry;

/**
 * The builder's Site editor payload (one fetch for the sidebar): the
 * site-page catalog, the store's CMS pages (id + title/slug per
 * language), the active languages and the theme registry — the same
 * languages mapping the themes landing payload uses.
 */
class ListSitePagesController extends Controller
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

        $pages = app(ContentGatewayInterface::class)
            ->listPagesWithTranslations();

        return response()->json([
            'data' => [
                'sitePages' => array_values(SitePageRegistry::all()),
                'pages' => $pages,
                'languages' => $languages,
                'themes' => array_values(ThemeRegistry::all()),
            ],
        ]);
    }
}
