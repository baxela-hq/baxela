<?php

namespace Modules\Carousel\Actions\Admin\CarouselSlide;

use Illuminate\Support\Facades\DB;
use Modules\Carousel\Exceptions\CarouselSlide\DeletionFailedException;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Core\Contracts\Events\Carousel\CarouselSlideDeletedEvent;
use Throwable;

class DeleteCarouselSlideAction extends AbstractCarouselSlideAction
{
    /**
     * @throws DeletionFailedException|Throwable
     */
    public function handle(string $carouselId, string $slideId): bool
    {
        $record = CarouselSlide::query()
            ->where(CarouselSlideSchema::CAROUSEL_ID, $carouselId)
            ->findOrFail($slideId);

        try {
            DB::beginTransaction();

            $record->delete();

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new DeletionFailedException;
        }

        event(CarouselSlideDeletedEvent::fill([
            'id' => (int) $record->getKey(),
            'carousel_id' => (int) $record->{CarouselSlideSchema::CAROUSEL_ID},
        ]));

        return true;
    }
}
