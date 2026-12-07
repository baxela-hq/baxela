<?php

namespace Modules\Carousel\Actions\Admin\Carousel;

use Illuminate\Support\Facades\DB;
use Modules\Carousel\Exceptions\Carousel\DeletionFailedException;
use Modules\Carousel\Models\Carousel;
use Modules\Core\Contracts\Events\Carousel\CarouselDeletedEvent;
use Throwable;

class DeleteCarouselAction extends AbstractCarouselAction
{
    /**
     * @throws DeletionFailedException|Throwable
     */
    public function handle(string $id): bool
    {
        $record = Carousel::query()->findOrFail($id);

        try {
            DB::beginTransaction();

            // Slides and both translation tables go with the composite
            // foreign keys' cascade.
            $record->delete();

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new DeletionFailedException;
        }

        event(CarouselDeletedEvent::fill(['id' => (int) $record->getKey()]));

        return true;
    }
}
