<?php

namespace Modules\Content\Http\Requests\Admin\Page;

use Illuminate\Foundation\Http\FormRequest;
use Modules\Content\Schemas\Page\PageSchema;

class PageHomeRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            PageSchema::IS_HOME => ['required', 'boolean'],
        ];
    }

    public function authorize(): bool
    {
        return true;
    }
}
