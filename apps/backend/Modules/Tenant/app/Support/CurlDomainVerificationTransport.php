<?php

namespace Modules\Tenant\Support;

use Modules\Tenant\Contracts\DomainVerificationTransport;

/**
 * CURL transport pinned to the pre-resolved, validated IP via
 * CURLOPT_RESOLVE (multi-tenancy §9.7, row 90). Redirects are never
 * followed, the peer address is re-checked after connect, and only HTTP
 * 200 bodies are accepted.
 */
final class CurlDomainVerificationTransport implements DomainVerificationTransport
{
    public function fetch(string $url, string $domain, string $ip, int $port): ?string
    {
        $handle = curl_init($url);

        if ($handle === false) {
            return null;
        }

        curl_setopt_array($handle, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 8,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            // Pin the validated IP; the hostname stays for SNI + Host.
            CURLOPT_RESOLVE => [$domain.':'.$port.':'.$ip],
        ]);

        $body = curl_exec($handle);
        $status = (int) curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
        $peer = (string) curl_getinfo($handle, CURLINFO_PRIMARY_IP);

        curl_close($handle);

        if (! is_string($body) || $status !== 200 || $peer !== $ip) {
            return null;
        }

        return trim($body);
    }
}
