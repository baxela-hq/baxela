<?php

namespace Modules\Tenant\Actions\Admin\TenantDomain;

use LogicException;
use Modules\Core\Support\Tenancy\CentralOperations;
use Modules\Tenant\Exceptions\TenantDomain\VerificationFailedException;
use Modules\Tenant\Models\TenantDomain;
use Modules\Tenant\Operations\IssueDomainChallengeOperation;
use Modules\Tenant\Schemas\TenantDomain\TenantDomainSchema;
use Modules\Tenant\Support\DomainVerificationFetcher;

/**
 * Issues a fresh verification challenge for a pending store domain
 * (multi-tenancy §9.7, a platform operation). The token is 32 random bytes,
 * returned once in plaintext; only its SHA-256 hash is stored with the TTL.
 */
class IssueDomainChallengeAction
{
    public function __construct(private readonly CentralOperations $central) {}

    /**
     * @return array{domain: string, token: string, method: string, challenge_url: string, expires_at: string}
     */
    public function handle(string $id, string $domainId): array
    {
        $operation = new IssueDomainChallengeOperation((int) $id, (int) $domainId);

        $result = $this->central->run($operation, static::class);

        return is_array($result)
            ? $result
            : throw new LogicException('The tenant-domain.challenge operation did not return a challenge.');
    }

    /**
     * @return array{domain: string, token: string, method: string, challenge_url: string, expires_at: string}
     */
    public function execute(IssueDomainChallengeOperation $operation): array
    {
        $domain = TenantDomain::query()
            ->where(TenantDomainSchema::TENANT_ID, $operation->tenantId)
            ->whereKey($operation->domainId)
            ->firstOrFail();

        $status = (string) $domain->{TenantDomainSchema::STATUS};

        if ($status !== TenantDomainSchema::STATUS_PENDING) {
            // A verified domain keeps serving; re-verification is a release +
            // fresh attach today, not a mutation of a live host.
            throw new VerificationFailedException(httpStatus: 409);
        }

        $token = bin2hex(random_bytes(32));
        $expiresAt = now()->addHours(
            max(1, (int) config('core.tenancy.domain.verification_ttl_hours')),
        );

        $domain->update([
            TenantDomainSchema::VERIFICATION_TOKEN_HASH => hash('sha256', $token),
            TenantDomainSchema::VERIFICATION_METHOD => TenantDomainSchema::METHOD_HTTPS,
            TenantDomainSchema::VERIFICATION_EXPIRES_AT => $expiresAt,
        ]);

        return [
            'domain' => (string) $domain->{TenantDomainSchema::DOMAIN},
            'token' => $token,
            'method' => TenantDomainSchema::METHOD_HTTPS,
            'challenge_url' => sprintf(
                'https://%s%s',
                (string) $domain->{TenantDomainSchema::DOMAIN},
                DomainVerificationFetcher::CHALLENGE_PATH,
            ),
            'expires_at' => $expiresAt->toIso8601String(),
        ];
    }
}
