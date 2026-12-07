<?php

namespace Modules\Builder\Transformers\Admin\ThemeLayout;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin array{revision: int, state: string, layout: mixed, media: array<int, mixed>}
 */
class ThemeLayoutResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $layout = $this->resource['layout'] ?? null;

        // document | empty | missing — the storefront's fallback chain
        // reads this; never infer intent from a null layout. The save
        // path derives it from the just-written document.
        $state = $this->resource['state']
            ?? ($layout === null ? 'missing' : ($layout->blocks() === [] ? 'empty' : 'document'));

        return [
            'revision' => $this->resource['revision'],
            'state' => $state,
            'layout' => $layout !== null ? $layout->root : null,
            'media' => (object) ($this->resource['media'] ?? []),
        ];
    }
}
