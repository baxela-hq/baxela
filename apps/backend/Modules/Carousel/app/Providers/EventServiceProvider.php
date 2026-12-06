<?php

namespace Modules\Carousel\Providers;

use Illuminate\Foundation\Support\Providers\EventServiceProvider as ServiceProvider;
use Modules\Core\Contracts\Events\Carousel\CarouselCreatedEvent;
use Modules\Core\Contracts\Events\Carousel\CarouselDeletedEvent;
use Modules\Core\Contracts\Events\Carousel\CarouselSlideCreatedEvent;
use Modules\Core\Contracts\Events\Carousel\CarouselSlideDeletedEvent;
use Modules\Core\Contracts\Events\Carousel\CarouselSlideUpdatedEvent;
use Modules\Core\Contracts\Events\Carousel\CarouselUpdatedEvent;
use Modules\Core\Listeners\LogAllEvents;

class EventServiceProvider extends ServiceProvider
{
    /**
     * The event handler mappings for the application.
     *
     * @var array<string, array<int, string>>
     */
    protected $listen = [
        CarouselCreatedEvent::class => [LogAllEvents::class],
        CarouselUpdatedEvent::class => [LogAllEvents::class],
        CarouselDeletedEvent::class => [LogAllEvents::class],
        CarouselSlideCreatedEvent::class => [LogAllEvents::class],
        CarouselSlideUpdatedEvent::class => [LogAllEvents::class],
        CarouselSlideDeletedEvent::class => [LogAllEvents::class],
    ];

    /**
     * Indicates if events should be discovered.
     *
     * @var bool
     */
    protected static $shouldDiscoverEvents = true;

    /**
     * Configure the proper event listeners for email verification.
     */
    protected function configureEmailVerification(): void {}
}
