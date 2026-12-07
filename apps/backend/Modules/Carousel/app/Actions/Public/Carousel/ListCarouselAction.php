<?php

namespace Modules\Carousel\Actions\Public\Carousel;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;

class ListCarouselAction extends AbstractCarouselAction
{
    /** The binding contract caps a carousel's bound slides at 12. */
    private const int BINDING_SLIDE_CAP = 12;

    /**
     * @return Collection<int, Carousel>
     */
    public function handle(Request $request): Collection
    {
        // The slug filter is the binding path (carousel.slides provider):
        // one whole carousel with its active slides, capped to the
        // provider contract. Unfiltered lists keep serving summaries.
        $slug = $request->input('filter.slug');

        if (is_string($slug) && $slug !== '') {
            return $this->scope()
                ->where(CarouselSchema::SLUG, $slug)
                ->get()
                ->each($this->capSlides(...));
        }

        return $this->summaryScope()->get();
    }

    private function capSlides(Carousel $carousel): void
    {
        $carousel->setRelation(
            CarouselSchema::RES_SLIDES,
            $carousel->slides->take(self::BINDING_SLIDE_CAP)
        );
    }
}
