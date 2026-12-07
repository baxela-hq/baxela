<?php

namespace Modules\Carousel\Actions\Public\Carousel;

use Illuminate\Database\Eloquent\Collection;
use Modules\Carousel\Models\Carousel;

class ListCarouselAction extends AbstractCarouselAction
{
    /** @return Collection<int, Carousel> */
    public function handle(): Collection
    {
        return $this->summaryScope()->get();
    }
}
