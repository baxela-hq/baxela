<?php

namespace Modules\Core\Contracts\Events\Carousel;

use Modules\Core\Contracts\Events\AbstractBaseEvent;

class CarouselSlideUpdatedEvent extends AbstractBaseEvent
{
    public int $id;

    public int $carousel_id;

    public ?int $position;
}
