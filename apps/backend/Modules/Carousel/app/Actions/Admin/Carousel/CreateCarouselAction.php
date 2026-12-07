<?php

namespace Modules\Carousel\Actions\Admin\Carousel;

use Illuminate\Support\Facades\DB;
use Modules\Carousel\Exceptions\Carousel\CreationFailedException;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Core\Contracts\Events\Carousel\CarouselCreatedEvent;
use Throwable;

class CreateCarouselAction extends AbstractCarouselAction
{
    /**
     * @throws CreationFailedException|Throwable
     */
    /** @param  array<string, mixed>  $data */
    public function handle(array $data): Carousel
    {
        try {
            DB::beginTransaction();

            $record = Carousel::query()->create([
                CarouselSchema::SLUG => $data[CarouselSchema::SLUG],
                CarouselSchema::IS_ACTIVE => $data[CarouselSchema::IS_ACTIVE],
            ]);

            foreach ($data[CarouselSchema::RES_TRANSLATIONS] as $translation) {
                $record->translations()->create($translation);
            }

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new CreationFailedException;
        }

        event(CarouselCreatedEvent::fill($record->toArray()));

        return $record->load(CarouselSchema::RES_TRANSLATIONS);
    }
}
