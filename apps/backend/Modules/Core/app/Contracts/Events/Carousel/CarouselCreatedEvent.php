<?php

namespace Modules\Core\Contracts\Events\Carousel;

use Modules\Core\Contracts\Events\AbstractBaseEvent;

class CarouselCreatedEvent extends AbstractBaseEvent
{
    public int $id;

    public string $slug;

    public bool $is_active;

    public string $created_at;
}
