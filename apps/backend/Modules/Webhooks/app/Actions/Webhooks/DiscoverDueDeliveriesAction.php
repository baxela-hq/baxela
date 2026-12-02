<?php

namespace Modules\Webhooks\Actions\Webhooks;

use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Webhooks\Jobs\DeliverWebhookJob;
use Modules\Webhooks\Models\WebhookDelivery;
use Modules\Webhooks\Operations\DiscoverDueDeliveriesOperation;
use Modules\Webhooks\Schemas\WebhookDelivery\WebhookDeliverySchema;

/**
 * The delivery sweep, two-stage (multi-tenancy §6.7.2 bootstrap): stage 1
 * is a registered central operation reading due delivery ids across
 * stores — reads only; stage 2 dispatches each delivery under its OWN
 * tenant's context, so the job's payload carries the store and every
 * attempt is row-authoritative (§6.2). The job's atomic claim makes
 * duplicate enqueues harmless.
 */
class DiscoverDueDeliveriesAction
{
    /**
     * Stage 2 only: dispatch one discovered delivery under its own store.
     * (Stage 1 — the central read — is the caller's: it runs through
     * CentralOperations in the command so the bootstrap entry stays
     * visible at the command boundary, §6.7.2.)
     *
     * @param  array{id: string, tenant_id: int}  $delivery
     */
    public function dispatchUnderTenant(array $delivery): void
    {
        app(TenantContext::class)->runForTenant($delivery['tenant_id'], function () use ($delivery): void {
            DeliverWebhookJob::dispatch($delivery['id']);
        });
    }

    /** Runs inside CentralOperations::run() — central reads only.
     *
     * @return list<array{id: string, tenant_id: int}>
     */
    public function execute(DiscoverDueDeliveriesOperation $operation): array
    {
        $leaseCutoff = now()->subSeconds((int) config('webhooks.claim_lease_seconds'));

        return WebhookDelivery::query()
            ->whereIn(WebhookDeliverySchema::STATUS, ['pending', 'failed_retryable'])
            ->where(function ($query) use ($leaseCutoff): void {
                $query
                    ->whereNull(WebhookDeliverySchema::CLAIM_TOKEN)
                    ->orWhere(WebhookDeliverySchema::CLAIMED_AT, '<', $leaseCutoff);
            })
            ->where(function ($query): void {
                $query
                    ->whereNull(WebhookDeliverySchema::NEXT_ATTEMPT_AT)
                    ->orWhere(WebhookDeliverySchema::NEXT_ATTEMPT_AT, '<=', now());
            })
            ->limit(100)
            ->get([WebhookDeliverySchema::ID, TenantColumn::TENANT_ID])
            ->map(static fn ($delivery): array => [
                'id' => (string) $delivery->getKey(),
                'tenant_id' => (int) $delivery->getAttribute(TenantColumn::TENANT_ID),
            ])
            ->all();
    }
}
