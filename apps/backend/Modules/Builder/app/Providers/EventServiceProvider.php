<?php

namespace Modules\Builder\Providers;

use Illuminate\Foundation\Support\Providers\EventServiceProvider as ServiceProvider;
use Modules\Builder\Listeners\SeedThemeLayoutsListener;
use Modules\Core\Contracts\Events\Tenant\TenantProvisionedEvent;

class EventServiceProvider extends ServiceProvider
{
    protected $listen = [
        // Theme composition: eagerly provision a new store's block-theme
        // layouts (the lazy Show initializer remains the deterministic
        // guarantee when language config arrives later).
        TenantProvisionedEvent::class => [SeedThemeLayoutsListener::class],
    ];
}
