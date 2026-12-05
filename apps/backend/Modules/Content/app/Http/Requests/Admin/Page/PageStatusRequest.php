<?php

namespace Modules\Content\Http\Requests\Admin\Page;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Enum;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageStatusEnum;

class PageStatusRequest extends FormRequest
{
    /** @return array<string, list<string|Enum>> */
    public function rules(): array
    {
        return [
            PageSchema::STATUS => ['required', new Enum(PageStatusEnum::class)],
        ];
    }

    public function authorize(): bool
    {
        return true;
    }
}
