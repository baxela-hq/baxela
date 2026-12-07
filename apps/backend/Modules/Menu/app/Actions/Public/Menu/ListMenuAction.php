<?php

namespace Modules\Menu\Actions\Public\Menu;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Modules\Menu\Schemas\Menu\MenuSchema;

class ListMenuAction extends AbstractMenuAction
{
    public function handle(Request $request): Collection
    {
        // The location filter is the binding path (navigation.menu
        // provider): the one menu a chrome region asked for, links
        // already nested by the shared scope.
        $location = $request->input('filter.location');

        return $this->scope()
            ->when(is_string($location) && $location !== '', fn (Builder $query) => $query->where(MenuSchema::LOCATION, $location))
            ->get();
    }
}
