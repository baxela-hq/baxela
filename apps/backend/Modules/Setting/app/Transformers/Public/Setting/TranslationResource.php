<?php

namespace Modules\Setting\Transformers\Public\Setting;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Setting\Models\Translation;
use Modules\Setting\Schemas\Translation\TranslationSchema;

/** @mixin Translation */
class TranslationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            TranslationSchema::ID => $this->resource->id,
            TranslationSchema::LANGUAGE_ID => $this->resource->{TranslationSchema::LANGUAGE_ID},
            TranslationSchema::VALUE => $this->resource->{TranslationSchema::VALUE},
        ];
    }
}
