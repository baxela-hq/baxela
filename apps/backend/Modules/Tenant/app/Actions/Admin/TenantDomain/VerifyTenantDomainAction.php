<?php

namespace Modules\Tenant\Actions\Admin\TenantDomain;

use LogicException;
use Modules\Core\Support\Tenancy\CentralOperations;
use Modules\Tenant\Exceptions\TenantDomain\VerificationExpiredException;
use Modules\Tenant\Exceptions\TenantDomain\VerificationFailedException;
use Modules\Tenant\Models\TenantDomain;
use Modules\Tenant\Operations\VerifyTenantDomainOperation;
use Modules\Tenant\Schemas\TenantDomain\TenantDomainSchema;
use Modules\Tenant\Support\DomainVerificationFetcher;

/**
 * Verifies a pending store domain against its published challenge
 * (multi-tenancy §9.7). The fetch is HTTPS-only and pinned to the
 * pre-resolved public IP; the token is compared in constant time. An
 * expired challenge is rejected and the domain STAYS pending (row 74).
 */
class VerifyTenantDomainAction
{
    public function __construct(
        private readonly CentralOperations $central,
        private readonly DomainVerificationFetcher $fetcher,
    ) {}

    public function handle(string $id, string $domainId): TenantDomain
    {
        $operation = new VerifyTenantDomainOperation((int) $id, (int) $domainId);

        $result = $this->central->run($operation, static::class);

        return $result instanceof TenantDomain
            ? $result
            : throw new LogicException('The tenant-domain.verify operation did not return a domain.');
    }

    /** Runs inside CentralOperations::run(). */
    public function execute(VerifyTenantDomainOperation $operation): TenantDomain
    {
        $domain = TenantDomain::query()
            ->where(TenantDomainSchema::TENANT_ID, $operation->tenantId)
            ->whereKey($operation->domainId)
            ->firstOrFail();

        $status = (string) $domain->{TenantDomainSchema::STATUS};

        if ($status === TenantDomainSchema::STATUS_VERIFIED) {
            return $domain;
        }

        if ($status !== TenantDomainSchema::STATUS_PENDING) {
            throw new VerificationFailedException(httpStatus: 409);
        }

        $hash = (string) ($domain->{TenantDomainSchema::VERIFICATION_TOKEN_HASH} ?? '');
        $expiresAt = $domain->{TenantDomainSchema::VERIFICATION_EXPIRES_AT};

        if ($hash === '' || $expiresAt === null) {
            throw new VerificationExpiredException;
        }

        if ($expiresAt->isPast()) {
            throw new VerificationExpiredException;
        }

        $token = $this->fetcher->fetchToken((string) $domain->{TenantDomainSchema::DOMAIN});

        if ($token === null || $token === '' || ! hash_equals($hash, hash('sha256', $token))) {
            // Unreachable, empty, or wrong proof: the domain stays pending.
            throw new VerificationFailedException;
        }

        $domain->update([
            TenantDomainSchema::STATUS => TenantDomainSchema::STATUS_VERIFIED,
            TenantDomainSchema::VERIFIED_AT => now(),
            TenantDomainSchema::VERIFICATION_TOKEN_HASH => null,
            TenantDomainSchema::VERIFICATION_EXPIRES_AT => null,
        ]);

        return $domain;
    }
}
