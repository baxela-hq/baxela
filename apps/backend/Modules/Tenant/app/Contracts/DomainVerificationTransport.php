<?php

namespace Modules\Tenant\Contracts;

/**
 * One outbound verification fetch (multi-tenancy §9.7). The implementation
 * MUST connect to the supplied, already-validated IP while preserving the
 * hostname for TLS SNI / the HTTP Host header — never resolve again.
 */
interface DomainVerificationTransport
{
    public function fetch(string $url, string $domain, string $ip, int $port): ?string;
}
