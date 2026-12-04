<?php

namespace Modules\Tenant\Support;

use Modules\Tenant\Contracts\DomainVerificationTransport;

/**
 * HTTPS-first domain verification fetch (multi-tenancy §9.7). Resolves the
 * domain once, rejects it unless every address is public, then hands the
 * validated IP to the transport, which pins the connection to it. The
 * fetcher never lets the transport perform a second DNS lookup.
 */
final class DomainVerificationFetcher
{
    public const string CHALLENGE_PATH = '/.well-known/baxela-verification.txt';

    public function __construct(
        private readonly PublicIpResolver $resolver,
        private readonly DomainVerificationTransport $transport,
    ) {}

    public function fetchToken(string $domain): ?string
    {
        $ips = $this->resolver->resolve($domain);

        if ($ips === []) {
            return null;
        }

        $ip = $ips[0];

        return $this->transport->fetch(
            'https://'.$domain.self::CHALLENGE_PATH,
            $domain,
            $ip,
            443,
        );
    }
}
