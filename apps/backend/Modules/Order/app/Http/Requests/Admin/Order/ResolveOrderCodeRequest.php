<?php

namespace Modules\Order\Http\Requests\Admin\Order;

use Illuminate\Foundation\Http\FormRequest;

class ResolveOrderCodeRequest extends FormRequest
{
    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        return [
            'order_code' => ['required', 'string', 'max:32'],
        ];
    }

    public function authorize(): bool
    {
        return true;
    }
}
