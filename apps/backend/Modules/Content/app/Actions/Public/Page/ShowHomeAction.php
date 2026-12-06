<?php

namespace Modules\Content\Actions\Public\Page;

use Illuminate\Database\Eloquent\Model;
use Modules\Content\Models\Page;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageStatusEnum;

class ShowHomeAction extends AbstractPageAction
{
    /**
     * Resolves the store's designated home page (E1): the page marked
     * `is_home`, when it is published. Null when nothing qualifies —
     * the controller answers 404 `home_not_set` and the storefront
     * renders its coded homepage.
     */
    public function handle(): ?Model
    {
        return $this->model
            ->where(PageSchema::IS_HOME, true)
            ->where(PageSchema::STATUS, PageStatusEnum::PUBLISHED)
            ->with(PageSchema::RES_TRANSLATIONS)
            ->first();
    }
}
