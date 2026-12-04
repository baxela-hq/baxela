<?php

namespace Modules\Catalog\Actions\Admin\Brand;

use Modules\Catalog\Models\Brand;
use Modules\Catalog\Schemas\Brand\BrandSchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;

class CreateBrandAction
{
    public function __construct(private readonly MediaGatewayInterface $media) {}

    /** @param  array<string, mixed>  $data */
    public function handle(array $data): Brand
    {
        // Attaching the logo is a reference-set mutation; the generation
        // row is locked first through the Core gateway contract.
        return MediaReferenceLocks::forIds(
            $this->media,
            [$data[BrandSchema::IMAGE_MEDIA_ID] ?? null],
            fn (): Brand => $this->create($data),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function create(array $data): Brand
    {
        $body = [
            BrandSchema::POSITION => $data[BrandSchema::POSITION],
            BrandSchema::IMAGE_MEDIA_ID => $data[BrandSchema::IMAGE_MEDIA_ID] ?? null,
            BrandSchema::IMAGE_URL => $data[BrandSchema::IMAGE_URL] ?? null,
        ];
        $record = Brand::query()->create($body);

        $translations = $data[BrandSchema::RES_TRANSLATIONS];
        foreach ($translations as $translation) {
            $record->translations()->create($translation);
        }

        $record = $record->refresh();

        return $record->load(BrandSchema::RES_TRANSLATIONS);
    }
}
