<?php

namespace Modules\Carousel\Actions\Admin\Carousel;

use Illuminate\Support\Facades\DB;
use Modules\Carousel\Exceptions\Carousel\UpdateFailedException;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Core\Contracts\Events\Carousel\CarouselUpdatedEvent;
use Throwable;

class UpdateCarouselAction extends AbstractCarouselAction
{
    /**
     * @throws UpdateFailedException|Throwable
     */
    /** @param  array<string, mixed>  $data */
    public function handle(string $id, array $data): Carousel
    {
        $record = Carousel::query()->findOrFail($id);

        try {
            DB::beginTransaction();

            $record->update([
                CarouselSchema::SLUG => $data[CarouselSchema::SLUG],
                CarouselSchema::IS_ACTIVE => $data[CarouselSchema::IS_ACTIVE],
            ]);

            $record->translations()->delete();
            foreach ($data[CarouselSchema::RES_TRANSLATIONS] as $translation) {
                $record->translations()->create($translation);
            }

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new UpdateFailedException;
        }

        event(CarouselUpdatedEvent::fill($record->toArray()));

        return $record->load(CarouselSchema::RES_TRANSLATIONS);
    }
}
