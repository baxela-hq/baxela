<?php

namespace Modules\Carousel\Actions\Public\Carousel;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;

abstract class AbstractCarouselAction
{
    public function __construct(protected Carousel $model) {}

    /**
     * Active carousels of the resolved store, eager-loading translations
     * only — the list endpoint serves summaries without slides.
     *
     * @return Builder<Carousel>
     */
    protected function summaryScope(): Builder
    {
        return $this->model
            ->where(CarouselSchema::IS_ACTIVE, true)
            ->with(CarouselSchema::RES_TRANSLATIONS);
    }

    /**
     * The full scope for the show endpoint: active slides only, ordered
     * deterministically (position, then id), with their translations.
     *
     * @return Builder<Carousel>
     */
    protected function scope(): Builder
    {
        return $this->model
            ->where(CarouselSchema::IS_ACTIVE, true)
            ->with([
                CarouselSchema::RES_SLIDES => fn (Relation $query) => $query
                    ->where(CarouselSlideSchema::IS_ACTIVE, true)
                    ->orderBy(CarouselSlideSchema::POSITION)
                    ->orderBy(CarouselSlideSchema::ID),
                CarouselSchema::RES_SLIDES.'.'.CarouselSlideSchema::RES_TRANSLATIONS,
                CarouselSchema::RES_TRANSLATIONS,
            ]);
    }
}
