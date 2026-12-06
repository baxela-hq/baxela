<?php

namespace Modules\Carousel\Actions\Admin\CarouselSlide;

use Illuminate\Support\Facades\DB;
use Modules\Carousel\Exceptions\CarouselSlide\CreationFailedException;
use Modules\Carousel\Exceptions\CarouselSlide\InvalidImageReferenceException;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Core\Contracts\Events\Carousel\CarouselSlideCreatedEvent;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Throwable;

class CreateCarouselSlideAction extends AbstractCarouselSlideAction
{
    public function __construct(private readonly MediaGatewayInterface $media, CarouselSlide $model)
    {
        parent::__construct($model);
    }

    /**
     * @throws CreationFailedException|InvalidImageReferenceException|Throwable
     */
    /** @param  array<string, mixed>  $data */
    public function handle(string $carouselId, array $data): CarouselSlide
    {
        // Parent ownership first: an unknown carousel 404s before any
        // image work (every slide operation scopes tenant + carousel).
        Carousel::query()->findOrFail($carouselId);

        // A newly attached image must exist in this store (media id 422,
        // not a lock-time 404) — Media is tenant-scoped, so an id from
        // another store resolves to null here.
        $mediaId = (int) $data[CarouselSlideSchema::IMAGE_MEDIA_ID];
        $image = $this->media->findById($mediaId);
        if ($image === null) {
            throw new InvalidImageReferenceException;
        }

        // The stored reference is derived from the media row, never
        // trusted from the client: id and key always describe the same
        // asset. Attaching is a reference-set mutation, so the generation
        // row is locked first (multi-tenancy §6.4, row 123).
        return MediaReferenceLocks::forIds(
            $this->media,
            [$mediaId],
            fn (): CarouselSlide => $this->create($carouselId, $data, $mediaId, $image->path),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function create(string $carouselId, array $data, int $mediaId, string $imageUrl): CarouselSlide
    {
        try {
            DB::beginTransaction();

            // Serialize with reorder and sibling creates: the parent row's
            // lock is the shared ordering point before appending.
            Carousel::query()->whereKey((int) $carouselId)->lockForUpdate()->firstOrFail();

            $record = CarouselSlide::query()->create([
                CarouselSlideSchema::CAROUSEL_ID => (int) $carouselId,
                CarouselSlideSchema::POSITION => $data[CarouselSlideSchema::POSITION]
                    ?? $this->nextPosition($carouselId),
                CarouselSlideSchema::IS_ACTIVE => $data[CarouselSlideSchema::IS_ACTIVE],
                CarouselSlideSchema::IMAGE_MEDIA_ID => $mediaId,
                CarouselSlideSchema::IMAGE_URL => $imageUrl,
                CarouselSlideSchema::URL => $data[CarouselSlideSchema::URL],
                CarouselSlideSchema::TARGET => $data[CarouselSlideSchema::TARGET],
            ]);

            foreach ($data[CarouselSlideSchema::RES_TRANSLATIONS] as $translation) {
                $record->translations()->create($translation);
            }

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new CreationFailedException;
        }

        event(CarouselSlideCreatedEvent::fill($record->toArray()));

        return $record->load(CarouselSlideSchema::RES_TRANSLATIONS);
    }

    private function nextPosition(string $carouselId): int
    {
        $max = (int) CarouselSlide::query()
            ->where(CarouselSlideSchema::CAROUSEL_ID, (int) $carouselId)
            ->max(CarouselSlideSchema::POSITION);

        return $max + 1;
    }
}
