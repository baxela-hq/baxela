<?php

namespace Modules\Carousel\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;

/**
 * Slide call-to-action URL contract (docs/plans/carousel.md §5): the value
 * is either a relative path beginning with a single slash (query string and
 * fragment allowed) or an absolute http/https URL. Everything else —
 * `javascript:`, `data:`, `mailto:`, protocol-relative `//example.com`,
 * bare hosts, embedded whitespace — is rejected: the value eventually
 * becomes a clickable storefront link, so executable schemes must never
 * reach the database.
 */
final class CarouselUrlRule implements ValidationRule
{
    /**
     * Run the validation rule.
     *
     * @param  Closure(string, ?string=): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || $value === '') {
            return; // nullability is the request's job
        }

        if (preg_match('/\s/', $value) === 1) {
            $fail(__('validation.url'));

            return;
        }

        // Relative path: must start with exactly one slash.
        if (str_starts_with($value, '/')) {
            if (str_starts_with($value, '//')) {
                $fail(__('validation.url'));
            }

            return;
        }

        // Absolute URL: only http and https, with a host.
        $scheme = parse_url($value, PHP_URL_SCHEME);
        $host = parse_url($value, PHP_URL_HOST);

        if (! in_array(strtolower((string) $scheme), ['http', 'https'], true) || ! is_string($host) || $host === '') {
            $fail(__('validation.url'));
        }
    }
}
