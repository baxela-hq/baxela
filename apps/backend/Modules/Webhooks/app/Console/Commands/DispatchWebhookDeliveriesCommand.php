<?php

namespace Modules\Webhooks\Console\Commands;

use Illuminate\Console\Command;
use Modules\Core\Support\Tenancy\CentralOperations;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Webhooks\Actions\Webhooks\DiscoverDueDeliveriesAction;
use Modules\Webhooks\Operations\DiscoverDueDeliveriesOperation;
use Throwable;

/**
 * The delivery sweep, bootstrap mode (multi-tenancy §6.7.2): stage 1 is
 * the registered central discovery operation — read-only, cross-store;
 * stage 2 dispatches each delivery under its OWN tenant's context, so
 * the job's payload carries the store and every attempt is
 * row-authoritative (§6.2). The job's atomic claim makes duplicate
 * enqueues harmless.
 */
class DispatchWebhookDeliveriesCommand extends Command
{
    protected $signature = 'webhooks:dispatch-deliveries';

    protected $description = 'Enqueue due webhook deliveries (gap-C2 D3 sweep — part of the correctness model)';

    public function handle(CentralOperations $central, DiscoverDueDeliveriesAction $action): int
    {
        /** @var list<array{id: string, tenant_id: int}> $due */
        $due = $central->run(new DiscoverDueDeliveriesOperation, static::class.': delivery sweep');

        $context = app(TenantContext::class);
        $enqueued = 0;

        foreach ($due as $delivery) {
            try {
                $context->runForTenant($delivery['tenant_id'], function () use ($action, $delivery): void {
                    $action->dispatchUnderTenant($delivery);
                });

                $enqueued++;
            } catch (Throwable $e) {
                // One store's failure never blocks the others (§6.7.2).
                report($e);
            }
        }

        $this->info("Enqueued {$enqueued} webhook deliveries.");

        return self::SUCCESS;
    }
}
