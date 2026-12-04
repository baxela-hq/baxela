<?php

namespace Modules\Catalog\Actions\Admin\Category;

use Modules\Catalog\Models\Category;
use Modules\Catalog\Schemas\Category\CategoryAttributeSchema;
use Modules\Catalog\Schemas\Category\CategorySchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;

class CreateCategoryAction
{
    public function __construct(private readonly MediaGatewayInterface $media) {}

    /** @param  array<string, mixed>  $data */
    public function handle(array $data): Category
    {
        return MediaReferenceLocks::forIds(
            $this->media,
            [$data[CategorySchema::IMAGE_MEDIA_ID] ?? null],
            fn (): Category => $this->create($data),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function create(array $data): Category
    {
        $body = [
            CategorySchema::PARENT_ID => $data[CategorySchema::PARENT_ID],
            CategorySchema::POSITION => $data[CategorySchema::POSITION],
            CategorySchema::IMAGE_MEDIA_ID => $data[CategorySchema::IMAGE_MEDIA_ID] ?? null,
            CategorySchema::IMAGE_URL => $data[CategorySchema::IMAGE_URL] ?? null,
        ];
        $record = Category::query()->create($body);

        $translations = $data[CategorySchema::RES_TRANSLATIONS];
        foreach ($translations as $translation) {
            $record->translations()->create($translation);
        }

        $record->attributes()->attach($this->attributePivotData($data));

        $record = $record->refresh();

        return $record->load(CategorySchema::RES_TRANSLATIONS, CategorySchema::RES_ATTRIBUTES);
    }

    /**
     * Map the request's attribute id order to pivot positions.
     */
    private function attributePivotData(array $data): array
    {
        $pivot = [];
        $attributeIds = $data[CategoryAttributeSchema::REQ_ATTRIBUTE_IDS] ?? [];
        foreach (array_values($attributeIds) as $index => $attributeId) {
            $pivot[$attributeId] = [CategoryAttributeSchema::POSITION => $index];
        }

        return $pivot;
    }
}
