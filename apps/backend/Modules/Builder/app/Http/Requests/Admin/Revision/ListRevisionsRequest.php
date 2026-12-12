<?php

namespace Modules\Builder\Http\Requests\Admin\Revision;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwnerKind;

class ListRevisionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'kind' => ['required', 'string', Rule::enum(LayoutOwnerKind::class)],
            'page_id' => ['required_if:kind,page', 'integer'],
            'type' => ['required_if:kind,page_type', 'string'],
            'theme' => ['required_if:kind,theme_layout', 'string'],
            'region' => ['required_if:kind,theme_layout', 'string'],
            'owner_id' => ['required_if:kind,template', 'integer'],
            'language' => ['required_unless:kind,template', 'string'],
        ];
    }
}
