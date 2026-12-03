<?php

namespace Modules\Tenant\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/** Verifies a store domain against its published challenge (§9.7, row 74/90). */
final class VerifyTenantDomainOperation implements CentralOperation
{
    public function __construct(public readonly int $tenantId, public readonly int $domainId) {}

    public function id(): string
    {
        return 'tenant-domain.verify';
    }
}
