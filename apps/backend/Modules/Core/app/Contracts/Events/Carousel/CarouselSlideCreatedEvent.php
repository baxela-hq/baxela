<?php

namespace Modules\Core\Contracts\Events\Carousel;

use Modules\Core\Contracts\Events\AbstractBaseEvent;

class CarouselSlideCreatedEvent extends AbstractBaseEvent
{
    public int $id;

    public int $carousel_id;

    public ?int $position;

    public bool $is_active;

    public ?string $url;

    public ?string $target;

    public string $created_at;
}
