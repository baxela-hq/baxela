<?php

namespace Modules\Carousel\Actions\Admin\CarouselSlide;

use Illuminate\Support\Facades\DB;
use Modules\Carousel\Exceptions\CarouselSlide\InvalidImageReferenceException;
use Modules\Carousel\Exceptions\CarouselSlide\UpdateFailedException;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Core\Contracts\Events\Carousel\CarouselSlideUpdatedEvent;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Throwable;

class UpdateCarouselSlideAction extends AbstractCarouselSlideAction
{
    public function __construct(private readonly MediaGatewayInterface $media, CarouselSlide $model)
    {
        parent::__construct($model);
    }

    /**
     * @throws UpdateFailedException|InvalidImageReferenceException|Throwable
     */
    /** @param  array<string, mixed>  $data */
    public function handle(string $carouselId, string $slideId, array $data): CarouselSlide
    {
        $record = CarouselSlide::query()
            ->where(CarouselSlideSchema::CAROUSEL_ID, $carouselId)
            ->findOrFail($slideId);

        $newMediaId = (int) $data[CarouselSlideSchema::IMAGE_MEDIA_ID];
        $oldMediaId = (int) $record->{CarouselSlideSchema::IMAGE_MEDIA_ID};

        if ($newMediaId === $oldMediaId) {
            // Unchanged reference: no media lock and no gateway round-trip,
            // so editing title, url, target or the active flag never
            // depends on the image still existing.
            return $this->update($record, $data, $oldMediaId, (string) $record->{CarouselSlideSchema::IMAGE_URL});
        }

        // The replacement must exist in this store; the stored key is
        // derived from its media row.
        $image = $this->media->findById($newMediaId);
        if ($image === null) {
            throw new InvalidImageReferenceException;
        }

        // Both generations change their reference sets — but an old image
        // that is already gone has nothing left to protect and must not
        // block the repair (docs/plans/carousel.md §5).
        $lockIds = [$newMediaId];
        if ($this->media->findById($oldMediaId) !== null) {
            $lockIds[] = $oldMediaId;
        }

        return MediaReferenceLocks::forIds(
            $this->media,
            $lockIds,
            fn (): CarouselSlide => $this->update($record, $data, $newMediaId, $image->path),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function update(CarouselSlide $record, array $data, int $mediaId, string $imageUrl): CarouselSlide
    {
        try {
            DB::beginTransaction();

            $record->update([
                CarouselSlideSchema::POSITION => $data[CarouselSlideSchema::POSITION]
                    ?? $record->{CarouselSlideSchema::POSITION},
                CarouselSlideSchema::IS_ACTIVE => $data[CarouselSlideSchema::IS_ACTIVE],
                CarouselSlideSchema::IMAGE_MEDIA_ID => $mediaId,
                CarouselSlideSchema::IMAGE_URL => $imageUrl,
                CarouselSlideSchema::URL => $data[CarouselSlideSchema::URL],
                CarouselSlideSchema::TARGET => $data[CarouselSlideSchema::TARGET],
            ]);

            $record->translations()->delete();
            foreach ($data[CarouselSlideSchema::RES_TRANSLATIONS] as $translation) {
                $record->translations()->create($translation);
            }

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new UpdateFailedException;
        }

        event(CarouselSlideUpdatedEvent::fill([
            'id' => (int) $record->getKey(),
            'carousel_id' => (int) $record->{CarouselSlideSchema::CAROUSEL_ID},
            'position' => $record->{CarouselSlideSchema::POSITION} !== null
                ? (int) $record->{CarouselSlideSchema::POSITION}
                : null,
        ]));

        return $record->load(CarouselSlideSchema::RES_TRANSLATIONS);
    }
}
