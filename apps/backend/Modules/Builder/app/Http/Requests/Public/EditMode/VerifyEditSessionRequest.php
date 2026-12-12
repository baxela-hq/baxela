<?php

namespace Modules\Builder\Http\Requests\Public\EditMode;

use Illuminate\Foundation\Http\FormRequest;

class VerifyEditSessionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'token' => ['required', 'string', 'regex:/^[a-f0-9]{64}$/'],
        ];
    }
}
