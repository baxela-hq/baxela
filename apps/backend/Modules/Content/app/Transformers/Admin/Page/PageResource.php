<?php

namespace Modules\Content\Transformers\Admin\Page;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Content\Models\Page;
use Modules\Content\Schemas\Page\PageSchema;

/** @mixin Page */
class PageResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     */
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            PageSchema::ID => $this->{PageSchema::ID},
            PageSchema::STATUS => $this->{PageSchema::STATUS},
            PageSchema::IS_HOME => (bool) $this->{PageSchema::IS_HOME},
            PageSchema::IMAGE_MEDIA_ID => $this->{PageSchema::IMAGE_MEDIA_ID},
            PageSchema::IMAGE_URL => $this->{PageSchema::IMAGE_URL},
            PageSchema::CREATED_AT => $this->{PageSchema::CREATED_AT},
            PageSchema::UPDATED_AT => $this->{PageSchema::UPDATED_AT},
            PageSchema::RES_TRANSLATIONS => PageTranslationResource::collection($this->whenLoaded(PageSchema::RES_TRANSLATIONS)),
            PageSchema::RES_SEO => PageSeoTranslationResource::collection($this->whenLoaded(PageSchema::RES_SEO)),
        ];
    }
}
