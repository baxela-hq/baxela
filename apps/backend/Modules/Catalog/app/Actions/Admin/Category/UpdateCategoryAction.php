<?php

namespace Modules\Catalog\Actions\Admin\Category;

use Modules\Catalog\Models\Category;
use Modules\Catalog\Schemas\Category\CategoryAttributeSchema;
use Modules\Catalog\Schemas\Category\CategorySchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;

class UpdateCategoryAction
{
    public function __construct(private readonly MediaGatewayInterface $media) {}

    /** @param  array<string, mixed>  $data */
    public function handle(string $id, array $data): Category
    {
        $record = Category::query()->findOrFail($id);

        return MediaReferenceLocks::forIds(
            $this->media,
            [
                $record->{CategorySchema::IMAGE_MEDIA_ID},
                $data[CategorySchema::IMAGE_MEDIA_ID] ?? null,
            ],
            fn (): Category => $this->update($record, $data),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function update(Category $record, array $data): Category
    {
        $body = [
            CategorySchema::POSITION => $data[CategorySchema::POSITION],
            CategorySchema::IMAGE_MEDIA_ID => $data[CategorySchema::IMAGE_MEDIA_ID] ?? null,
            CategorySchema::IMAGE_URL => $data[CategorySchema::IMAGE_URL] ?? null,
        ];
        $record->update($body);

        $record->translations()->delete();
        $translations = $data[CategorySchema::RES_TRANSLATIONS];
        foreach ($translations as $translation) {
            $record->translations()->create($translation);
        }

        $record->attributes()->sync($this->attributePivotData($data));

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
