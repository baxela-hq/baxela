<?php

namespace Modules\Core\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;
use Modules\Core\Support\Slug;

/**
 * Reject slugs that would collide with a platform route (cart, checkout,
 * admin, …). The check runs on the sanitized form, so `Checkout` and
 * `check-out`-style casing cannot slip a reserved word through.
 */
final class NotReservedSlug implements ValidationRule
{
    /**
     * @param  Closure(string, ?string=): PotentiallyTranslatedString  $fail
     */
    public function validate(
        string $attribute,
        mixed $value,
        Closure $fail
    ): void {
        if (is_string($value) && Slug::isReserved($value)) {
            $fail(__('core::validation.slug_reserved'));
        }
    }
}
