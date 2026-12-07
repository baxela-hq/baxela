<?php

namespace Modules\Core\Contracts\Events\Carousel;

use Modules\Core\Contracts\Events\AbstractBaseEvent;

class CarouselUpdatedEvent extends AbstractBaseEvent
{
    public int $id;

    public string $slug;

    public bool $is_active;
}
