<?php

namespace Modules\Carousel\Actions\Admin\Carousel;

use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema as CTSchema;
use Modules\Core\Repositories\Filter\TranslationTitleFilter;
use Modules\Core\Utils\Pagination;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\QueryBuilder;

class ListCarouselAction extends AbstractCarouselAction
{
    /** @return LengthAwarePaginator<int, Carousel> */
    public function handle(): LengthAwarePaginator
    {
        $id = CarouselSchema::TABLE.'.'.CarouselSchema::ID;

        return QueryBuilder::for(Carousel::class)
            ->allowedFilters(
                AllowedFilter::exact(CarouselSchema::SLUG),
                AllowedFilter::exact(CarouselSchema::IS_ACTIVE),
                AllowedFilter::custom(CTSchema::TITLE, new TranslationTitleFilter),
            )
            ->allowedSorts(
                CarouselSchema::ID,
                CarouselSchema::SLUG,
                CarouselSchema::IS_ACTIVE,
                CarouselSchema::CREATED_AT,
            )
            ->select([
                $id,
                CarouselSchema::SLUG,
                CarouselSchema::IS_ACTIVE,
                CarouselSchema::TABLE.'.'.CarouselSchema::CREATED_AT,
                CarouselSchema::TABLE.'.'.CarouselSchema::UPDATED_AT,
            ])
            ->with(
                CarouselSchema::RES_TRANSLATIONS,
            )
            ->orderBy($id, 'desc')
            ->paginate(Pagination::perPage());
    }
}
