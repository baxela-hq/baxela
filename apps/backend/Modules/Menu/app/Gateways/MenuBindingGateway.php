<?php

namespace Modules\Menu\Gateways;

use Illuminate\Http\Request;
use Modules\Core\Contracts\Gateways\Bindings\MenuBindingGatewayInterface;
use Modules\Menu\Actions\Public\Menu\ListMenuAction;
use Modules\Menu\Models\Menu;
use Modules\Menu\Transformers\Public\Menu\MenuResource;
use Modules\Menu\Transformers\Public\MenuLink\MenuLinkResource;

/**
 * Menu binding data for the editor endpoint (theme composition): calls
 * the public list action with the binding's location filter and the
 * locale as Accept-Language, and returns plain arrays in the
 * navigation.menu wire type. Nested resource collections are mapped
 * explicitly — the HTTP path serializes them, the direct gateway call
 * does not. Opens no transaction of its own.
 */
class MenuBindingGateway implements MenuBindingGatewayInterface
{
    public function listMenusForBinding(array $query, string $locale): array
    {
        $request = Request::create('/api/v1/menu/public/menus', 'GET', [
            'filter' => ['location' => (string) $query['location']],
        ]);
        $request->headers->set('Accept-Language', $locale);

        $menus = app(ListMenuAction::class)->handle($request);

        return collect($menus)
            ->map(fn (Menu $menu): array => $this->menuArray($menu, $request))
            ->all();
    }

    /** @return array<string, mixed> */
    private function menuArray(Menu $menu, Request $request): array
    {
        $data = (new MenuResource($menu))->toArray($request);
        $data['links'] = collect($data['links'] ?? [])
            ->map(fn ($link): array => $this->linkArray($link, $request))
            ->all();

        return $data;
    }

    /** @return array<string, mixed> */
    private function linkArray(MenuLinkResource $link, Request $request): array
    {
        $data = $link->toArray($request);
        $data['children'] = collect($data['children'] ?? [])
            ->map(fn ($child): array => $this->linkArray($child, $request))
            ->all();

        return $data;
    }
}
