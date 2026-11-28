<?php

namespace Modules\Catalog\Actions\Admin\Brand;

use Modules\Catalog\Models\Brand;
use Modules\Catalog\Schemas\Brand\BrandSchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;

class UpdateBrandAction
{
    public function __construct(private readonly MediaGatewayInterface $media) {}

    /** @param  array<string, mixed>  $data */
    public function handle(string $id, array $data): Brand
    {
        $record = Brand::query()->findOrFail($id);

        // Both the detached and the attached generation change their
        // reference sets; lock both, ordered by id, before any write.
        return MediaReferenceLocks::forIds(
            $this->media,
            [
                $record->{BrandSchema::IMAGE_MEDIA_ID},
                $data[BrandSchema::IMAGE_MEDIA_ID] ?? null,
            ],
            fn (): Brand => $this->update($record, $data),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function update(Brand $record, array $data): Brand
    {
        $body = [
            BrandSchema::POSITION => $data[BrandSchema::POSITION],
            BrandSchema::IMAGE_MEDIA_ID => $data[BrandSchema::IMAGE_MEDIA_ID] ?? null,
            BrandSchema::IMAGE_URL => $data[BrandSchema::IMAGE_URL] ?? null,
        ];
        $record->update($body);

        $record->translations()->delete();
        $translations = $data[BrandSchema::RES_TRANSLATIONS];
        foreach ($translations as $translation) {
            $record->translations()->create($translation);
        }

        return $record->load(BrandSchema::RES_TRANSLATIONS);
    }
}
