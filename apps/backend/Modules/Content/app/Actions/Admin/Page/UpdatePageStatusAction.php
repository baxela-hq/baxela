<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageStatusEnum;

class UpdatePageStatusAction
{
    public function handle(string $id, PageStatusEnum $status): Page
    {
        return DB::transaction(function () use ($id, $status): Page {
            $record = Page::query()->lockForUpdate()->findOrFail($id);
            $record->update([PageSchema::STATUS => $status]);

            return $record->load(PageSchema::RES_TRANSLATIONS, PageSchema::RES_SEO);
        });
    }
}
