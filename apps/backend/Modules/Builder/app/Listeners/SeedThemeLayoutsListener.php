<?php

namespace Modules\Builder\Listeners;

use Modules\Builder\Actions\Admin\ThemeLayout\InitializeThemeLayoutAction;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Core\Contracts\Events\Tenant\TenantProvisionedEvent;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Support\Themes\ThemeRegistry;
use Throwable;

/**
 * Eager theme-layout provisioning (C21): a newly provisioned store
 * receives its block themes' default compositions through the existing
 * TenantProvisionedEvent lifecycle — the same one-time, existence-
 * guarded initializer the Show path uses lazily.
 *
 * C32: the event's tenant id is the authoritative identity — the
 * context is established for exactly this seeding inside runForTenant
 * (restored in its finally, even on failure) and never inherited from
 * whichever tenant happened to be active when the event fired.
 *
 * C37: provisioning always stays successful — a failed initialization
 * is reported and the lazy Show path retries deterministically; the
 * storefront serves coded fallbacks until then.
 */
class SeedThemeLayoutsListener
{
    public function __construct(private readonly InitializeThemeLayoutAction $initializer) {}

    public function handle(TenantProvisionedEvent $event): void
    {
        $regions = [
            BuilderThemeLayoutSchema::REGION_HEADER,
            BuilderThemeLayoutSchema::REGION_FOOTER,
            BuilderThemeLayoutSchema::REGION_HOME,
        ];

        $themes = array_filter(
            ThemeRegistry::all(),
            static fn (array $theme): bool => ($theme['type'] ?? null) === 'block'
        );

        try {
            app(TenantContext::class)->runForTenant($event->id, function () use ($themes, $regions): void {
                foreach (array_keys($themes) as $theme) {
                    foreach ($regions as $region) {
                        $this->initializer->handle((string) $theme, $region);
                    }
                }
            });
        } catch (Throwable $e) {
            report($e);
        }
    }
}
