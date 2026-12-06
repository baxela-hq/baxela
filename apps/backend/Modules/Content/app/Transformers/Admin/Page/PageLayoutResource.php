<?php

namespace Modules\Content\Transformers\Admin\Page;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin array{revision: int, layout: mixed, media: array<int, mixed>}
 */
class PageLayoutResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $layout = $this->resource['layout'] ?? null;

        return [
            'revision' => $this->resource['revision'],
            'layout' => $layout !== null ? $layout->root : null,
            'media' => (object) ($this->resource['media'] ?? []),
        ];
    }
}
