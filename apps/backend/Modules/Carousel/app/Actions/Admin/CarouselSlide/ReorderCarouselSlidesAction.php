<?php

namespace Modules\Carousel\Actions\Admin\CarouselSlide;

use Illuminate\Support\Facades\DB;
use Modules\Carousel\Exceptions\CarouselSlide\ReorderMismatchException;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Core\Contracts\Events\Carousel\CarouselSlideUpdatedEvent;
use Throwable;

/**
 * Atomic, complete-set reordering (docs/plans/carousel.md §5): the client
 * submits the new order of *every* slide of one carousel; the set must
 * match the carousel's slides exactly, the parent row serializes
 * concurrent reorder/create/delete operations, and positions are
 * renumbered 1..N inside one transaction. No media locks are taken —
 * reordering changes references to no media.
 *
 * @phpstan-type MovedSlide array{id: int, carousel_id: int, position: int}
 */
class ReorderCarouselSlidesAction extends AbstractCarouselSlideAction
{
    /**
     * @param  list<int>  $slideIds  every slide id of the carousel, in its new order
     *
     * @throws ReorderMismatchException|Throwable
     */
    public function handle(string $carouselId, array $slideIds): bool
    {
        Carousel::query()->findOrFail($carouselId);

        $this->assertCompleteSet($carouselId, $slideIds);

        /** @var list<MovedSlide> $moved */
        $moved = DB::transaction(function () use ($carouselId, $slideIds): array {
            // The serialization point shared with slide creation.
            Carousel::query()->whereKey((int) $carouselId)->lockForUpdate()->firstOrFail();

            // Re-read under the lock: a concurrent create or delete since
            // the pre-check invalidates the submitted set.
            $this->assertCompleteSet($carouselId, $slideIds);

            $current = CarouselSlide::query()
                ->where(CarouselSlideSchema::CAROUSEL_ID, (int) $carouselId)
                ->pluck(CarouselSlideSchema::POSITION, CarouselSlideSchema::ID);

            $changed = [];
            foreach ($slideIds as $index => $slideId) {
                $position = $index + 1;
                if ((int) $current->get($slideId, -1) === $position) {
                    continue;
                }

                CarouselSlide::query()
                    ->where(CarouselSlideSchema::CAROUSEL_ID, (int) $carouselId)
                    ->whereKey($slideId)
                    ->update([CarouselSlideSchema::POSITION => $position]);

                $changed[] = [
                    'id' => (int) $slideId,
                    'carousel_id' => (int) $carouselId,
                    'position' => $position,
                ];
            }

            return $changed;
        });

        // Audited like any other slide update, but only for slides that
        // actually moved — after commit, per the module's event rules.
        foreach ($moved as $slide) {
            event(CarouselSlideUpdatedEvent::fill($slide));
        }

        return true;
    }

    /**
     * The submitted ids must be exactly the carousel's current slide ids —
     * no duplicates, none missing, none foreign.
     *
     * @param  list<int>  $slideIds
     */
    private function assertCompleteSet(string $carouselId, array $slideIds): void
    {
        $existing = CarouselSlide::query()
            ->where(CarouselSlideSchema::CAROUSEL_ID, (int) $carouselId)
            ->pluck(CarouselSlideSchema::ID)
            ->map(fn (int $id): int => (int) $id)
            ->sort()
            ->values()
            ->all();

        $submitted = collect($slideIds)
            ->map(fn (int $id): int => (int) $id)
            ->sort()
            ->values()
            ->all();

        if ($submitted !== $existing) {
            throw new ReorderMismatchException;
        }
    }
}
