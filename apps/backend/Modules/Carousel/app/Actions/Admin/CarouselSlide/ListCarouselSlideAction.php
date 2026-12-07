<?php

namespace Modules\Carousel\Actions\Admin\CarouselSlide;

use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema as CSTSchema;
use Modules\Core\Repositories\Filter\TranslationTitleFilter;
use Modules\Core\Utils\Pagination;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class ListCarouselSlideAction extends AbstractCarouselSlideAction
{
    /** @return LengthAwarePaginator<int, CarouselSlide> */
    public function handle(string $carouselId): LengthAwarePaginator
    {
        // Unlike Menu's link list, an unknown parent 404s instead of
        // serving an empty page (docs/plans/carousel.md, review C6).
        Carousel::query()->findOrFail($carouselId);

        $id = CarouselSlideSchema::TABLE.'.'.CarouselSlideSchema::ID;

        return QueryBuilder::for(CarouselSlide::class)
            ->allowedFilters(
                AllowedFilter::exact(CarouselSlideSchema::IS_ACTIVE),
                AllowedFilter::custom(CSTSchema::TITLE, new TranslationTitleFilter),
            )
            ->allowedSorts(
                CarouselSlideSchema::ID,
                CarouselSlideSchema::POSITION,
            )
            ->select([
                $id,
                CarouselSlideSchema::CAROUSEL_ID,
                CarouselSlideSchema::POSITION,
                CarouselSlideSchema::IS_ACTIVE,
                CarouselSlideSchema::IMAGE_MEDIA_ID,
                CarouselSlideSchema::IMAGE_URL,
                CarouselSlideSchema::URL,
                CarouselSlideSchema::TARGET,
                CarouselSlideSchema::TABLE.'.'.CarouselSlideSchema::CREATED_AT,
                CarouselSlideSchema::TABLE.'.'.CarouselSlideSchema::UPDATED_AT,
            ])
            ->with(CarouselSlideSchema::RES_TRANSLATIONS)
            ->where(CarouselSlideSchema::CAROUSEL_ID, $carouselId)
            ->orderBy(CarouselSlideSchema::POSITION, 'asc')
            ->orderBy($id, 'asc')
            ->paginate(Pagination::perPage());
    }
}
