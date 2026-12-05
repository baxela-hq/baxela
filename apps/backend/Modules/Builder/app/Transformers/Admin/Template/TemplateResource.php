<?php

namespace Modules\Builder\Transformers\Admin\Template;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;

/** Payload: template model plus revision/layout/media/thumbnail keys. */
class TemplateResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var BuilderTemplate $template */
        $template = $this->resource['template'];

        $data = [
            BuilderTemplateSchema::ID => $template->{BuilderTemplateSchema::ID},
            BuilderTemplateSchema::NAME => $template->{BuilderTemplateSchema::NAME},
            BuilderTemplateSchema::STATUS => $template->{BuilderTemplateSchema::STATUS},
            BuilderTemplateSchema::THUMBNAIL_MEDIA_ID => $template->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID},
            'thumbnail' => $this->resource['thumbnail'] ?? null,
            BuilderTemplateSchema::CREATED_AT => $template->{BuilderTemplateSchema::CREATED_AT},
            BuilderTemplateSchema::UPDATED_AT => $template->{BuilderTemplateSchema::UPDATED_AT},
        ];

        if (array_key_exists('revision', $this->resource)) {
            $layout = $this->resource['layout'] ?? null;
            $data['revision'] = $this->resource['revision'];
            $data['layout'] = $layout !== null ? $layout->root : null;
            $data['media'] = (object) ($this->resource['media'] ?? []);
        }

        return $data;
    }
}
