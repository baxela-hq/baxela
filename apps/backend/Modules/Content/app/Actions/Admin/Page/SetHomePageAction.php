<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Content\Schemas\Page\PageSchema;

class SetHomePageAction
{
    /**
     * The dedicated designation toggle (E1): a list-row flip must not
     * force the panel to re-submit the whole form — the full update
     * path deletes and re-creates every translation. Same ordering as
     * the update path (§5.2): the row is locked first, the previous
     * designation is cleared before this row is set, in one transaction,
     * so the partial unique index never sees two homes.
     */
    public function handle(string $id, bool $isHome): Page
    {
        return DB::transaction(function () use ($id, $isHome): Page {
            $record = Page::query()->lockForUpdate()->findOrFail($id);

            if ($isHome) {
                Page::query()
                    ->where(PageSchema::IS_HOME, true)
                    ->whereKeyNot($record->getKey())
                    ->update([PageSchema::IS_HOME => null]);
            }

            $record->update([PageSchema::IS_HOME => $isHome ? true : null]);

            return $record->load(PageSchema::RES_TRANSLATIONS, PageSchema::RES_SEO);
        });
    }
}
