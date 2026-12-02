<?php

namespace Modules\Order\Operations;

use Modules\Core\Support\Tenancy\CentralOperation;

/**
 * The order-code lookup's bootstrap read (multi-tenancy §6.9, §6.5
 * Category 1): resolves an installation-wide order code to
 * (order id, store id) ONLY — ids, never order content. The caller
 * authorizes afterwards and loads the order under runForTenant.
 */
final class ResolveOrderCodeOperation implements CentralOperation
{
    public function __construct(public readonly string $orderCode) {}

    public function id(): string
    {
        return 'order.lookup';
    }
}
