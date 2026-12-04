<?php

namespace Modules\Tenant\Support;

/**
 * Resolves and validates the addresses a domain verification fetch may
 * reach (multi-tenancy §9.7, row 90). Mirrors the Webhooks UrlGuard rules:
 * every address must be public; zone identifiers are stripped and
 * IPv4-mapped IPv6 collapses to its IPv4 form so the private-range check
 * cannot be bypassed by a mapping or an alias.
 */
class PublicIpResolver
{
    /** @return list<string> */
    public function resolve(string $host): array
    {
        $host = strtolower(rtrim($host, '.'));

        $literal = $this->normalize($host);

        if ($literal !== null) {
            return [$literal];
        }

        $records = @dns_get_record($host, DNS_A | DNS_AAAA);

        if ($records === false || $records === []) {
            return [];
        }

        $ips = [];

        foreach ($records as $record) {
            $raw = $record['ip'] ?? $record['ipv6'] ?? null;

            if (! is_string($raw)) {
                continue;
            }

            $ip = $this->normalize($raw);

            if ($ip !== null) {
                $ips[] = $ip;
            }
        }

        return array_values(array_unique($ips));
    }

    /** Normalized public IP, or null when it is not publicly routable. */
    public function normalize(string $raw): ?string
    {
        $host = strtolower(explode('%', $raw)[0]);
        $packed = @inet_pton($host);

        if ($packed === false) {
            return null;
        }

        // IPv4-mapped IPv6 (::ffff:0:0/96) collapses to IPv4 before the
        // private/reserved checks.
        if (strlen($packed) === 16
            && substr($packed, 0, 12) === str_repeat("\x00", 10)."\xff\xff") {
            $packed = substr($packed, 12);
        }

        $ip = inet_ntop($packed);

        if ($ip === false
            || ! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return null;
        }

        return $ip;
    }
}
