<?php

namespace Modules\Auth\Http\Requests\Public\Auth;

use Illuminate\Foundation\Http\FormRequest;

class RedeemBuilderTicketRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            // bin2hex(random_bytes(32)) — 64 hex characters, the same
            // shape the 2FA challenge token uses.
            'ticket' => ['required', 'string', 'regex:/^[a-f0-9]{64}$/'],
        ];
    }

    public function authorize(): bool
    {
        return true;
    }
}
