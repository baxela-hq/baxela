<?php

namespace Modules\Core\Contracts\Events\Carousel;

use Modules\Core\Contracts\Events\AbstractBaseEvent;

class CarouselSlideDeletedEvent extends AbstractBaseEvent
{
    public int $id;

    public int $carousel_id;
}
