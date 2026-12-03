<?php

namespace Modules\Tenant\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/** Issues a fresh HTTPS/DNS verification challenge for a store domain (§9.7). */
final class IssueDomainChallengeOperation implements CentralOperation
{
    public function __construct(public readonly int $tenantId, public readonly int $domainId) {}

    public function id(): string
    {
        return 'tenant-domain.challenge';
    }
}
