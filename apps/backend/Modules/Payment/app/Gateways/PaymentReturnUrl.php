<?php

namespace Modules\Payment\Gateways;

use Modules\Core\Contracts\Gateways\Payment\DTOs\PaymentInitiateInput;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Payment\Exceptions\PaymentException;

/**
 * Storefront return URLs for hosted payment flows (multi-tenancy §8, phase 6).
 *
 * The storefront lives on the store's own verified domain, so the return URL
 * must be built from that domain — not from a static env value that points
 * every store at one host (the pre-phase-6 state). The request's resolved
 * tenant (TenantContext) is the source: its primary verified domain is first
 * in the snapshot's domains list (TenantGateway::snapshotOf orders by
 * is_primary desc). The request locale supplies the URL's language segment
 * (§6.10). In production a served store always has a verified domain; if the
 * resolved tenant somehow lacks one, resolution fails closed instead of
 * redirecting the shopper to the env fallback. Dev/test/zero-config, where
 * the built-in default tenant has no domain until seeded, keep the explicit
 * env URL.
 */
final class PaymentReturnUrl
{
    public static function resolve(PaymentInitiateInput $input, string $configKey, string $status = ''): string
    {
        $template = self::template($input, $configKey, $status);

        return str_replace('{order_code}', (string) $input->order_code, $template);
    }

    private static function template(PaymentInitiateInput $input, string $configKey, string $status): string
    {
        $origin = self::origin($input);

        if ($origin !== null) {
            // Built by hand: http_build_query() would percent-encode the
            // {order_code} placeholder before it is substituted.
            $query = 'order_code={order_code}';

            if ($status !== '') {
                $query .= '&status='.$status;
            }

            return $origin.'/'.self::locale($input).'/payment/return?'.$query;
        }

        // No tenant to derive a domain from (a single-store install with no
        // request tenant, or a unit test): an explicit env override is the
        // only remaining source. The built-in config default is localhost —
        // fine for dev, and the branch is unreachable once a tenant resolves.
        $configured = trim((string) config($configKey));

        if ($configured !== '') {
            return $configured;
        }

        throw PaymentException::gatewayUnconfigured();
    }

    private static function origin(PaymentInitiateInput $input): ?string
    {
        $explicit = self::normalizeOrigin($input->return_origin);

        if ($explicit !== null) {
            return $explicit;
        }

        if (app(TenantContext::class)->tenantId() === null) {
            return null;
        }

        $domain = app(TenantContext::class)->tenant()?->domains[0] ?? null;
        $origin = is_string($domain) ? self::normalizeOrigin($domain) : null;

        // A served store always has a verified domain in production; if it
        // somehow does not, fail closed instead of redirecting the shopper
        // to the env fallback. Dev/test/zero-config keep the explicit env
        // URL (the built-in default tenant has no domain until seeded).
        if ($origin === null && app()->environment('production')) {
            throw PaymentException::gatewayUnconfigured();
        }

        return $origin;
    }

    private static function locale(PaymentInitiateInput $input): string
    {
        $locale = trim((string) ($input->locale ?? ''));

        if ($locale !== '' && preg_match('/^[A-Za-z0-9_-]+$/', $locale) === 1) {
            return $locale;
        }

        $appLocale = trim((string) app()->getLocale());

        return $appLocale !== '' ? $appLocale : 'en';
    }

    private static function normalizeOrigin(?string $value): ?string
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        $candidate = preg_match('#^https?://#i', $value) === 1 ? $value : 'https://'.$value;

        $parts = parse_url($candidate);

        if (! is_array($parts) || ! isset($parts['scheme'], $parts['host'])) {
            return null;
        }

        $scheme = strtolower((string) $parts['scheme']);

        if ($scheme !== 'http' && $scheme !== 'https') {
            return null;
        }

        $host = strtolower((string) $parts['host']);
        $port = isset($parts['port']) ? ':'.$parts['port'] : '';

        // Dev hosts (localhost, loopback IPs) are served over plain HTTP;
        // every real store domain is HTTPS. The stored tenant domain carries
        // no scheme, so choose it here.
        if ($scheme === 'https' && (str_ends_with($host, 'localhost') || filter_var($host, FILTER_VALIDATE_IP) !== false)) {
            $scheme = 'http';
        }

        return $scheme.'://'.$host.$port;
    }
}
