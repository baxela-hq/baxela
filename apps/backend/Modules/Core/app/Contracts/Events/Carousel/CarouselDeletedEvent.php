<?php

namespace Modules\Core\Contracts\Events\Carousel;

use Modules\Core\Contracts\Events\AbstractBaseEvent;

class CarouselDeletedEvent extends AbstractBaseEvent
{
    public int $id;
}
