<?php

namespace Modules\Catalog\Actions\Admin\Product;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Modules\Catalog\Models\Image;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Schemas\Image\ImageCollectionEnum;
use Modules\Catalog\Schemas\Image\ImageSchema;
use Modules\Catalog\Schemas\Product\ProductAttributeValueSchema;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\Product\ProductTranslationSchema as PTSchema;
use Modules\Catalog\Schemas\Variant\VariantSchema as VSchema;
use Modules\Catalog\Search\SearchCursorManager;
use Modules\Core\Contracts\Events\Catalog\ProductUpdatedEvent;
use Modules\Core\Contracts\Gateways\Inventory\InventoryGatewayInterface;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Modules\Core\Support\Slug;

class UpdateProductAction
{
    use FiltersProductSeoTrait;

    public function __construct(private readonly MediaGatewayInterface $media) {}

    /** @param  array<string, mixed>  $data */
    public function handle(string $id, array $data): Model
    {
        $record = Product::query()->findOrFail($id);
        $oldIds = Image::query()
            ->where(ImageSchema::PRODUCT_ID, $record->{ProductSchema::ID})
            ->pluck(ImageSchema::MEDIA_ID)
            ->all();

        // Delete+recreate touches the old and the new generation's reference
        // set; lock both sides in id order before the transaction.
        return MediaReferenceLocks::forIds(
            $this->media,
            [...$oldIds, ...$this->imageMediaIds($data)],
            fn (): Model => $this->update($record, $data),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function update(Product $record, array $data): Model
    {
        return DB::transaction(function () use ($record, $data): Model {
            $record->update($data);
            $record->categories()->sync($data[ProductSchema::RES_CATEGORIES]);

            $record->shipping()->delete();
            if (isset($data[ProductSchema::RES_SHIPPING])) {
                $record->shipping()->create($data[ProductSchema::RES_SHIPPING]);
            }

            if (! empty($data[ProductSchema::RES_IMAGES])) {
                $record->images()->delete();
                foreach ($data[ProductSchema::RES_IMAGES] as $image) {
                    $record->images()->create($image);
                }
            }

            $record->translations()->delete();
            foreach ($data[ProductSchema::RES_TRANSLATIONS] as $translation) {
                $translation[PTSchema::SLUG] = Slug::unique(
                    $translation[PTSchema::SLUG],
                    ProductTranslation::class,
                    PTSchema::SLUG,
                    [PTSchema::LANGUAGE_ID => $translation[PTSchema::LANGUAGE_ID]],
                );
                $record->translations()->create($translation);
            }

            $record->seo()->delete();
            foreach ($this->filterProductSeo($data[ProductSchema::RES_SEO] ?? []) as $seo) {
                $record->seo()->create($seo);
            }

            $record->variants()->delete();
            foreach ($data[ProductSchema::RES_VARIANTS] as $variant) {
                $variantRecord = $record->variants()->create($variant);
                if (! empty($variant[VSchema::REQ_OPTION_VALUE_IDS])) {
                    $variantRecord->optionValues()->attach(array_values($variant[VSchema::REQ_OPTION_VALUE_IDS]));
                }

                // One optional photo per variant: a catalog_images row tied to
                // both the product and the fresh variant id. Variants are deleted
                // and recreated above, so the old rows are already cascade-gone —
                // sending image: null simply leaves the new variant without one.
                $image = $variant[VSchema::RES_IMAGE] ?? null;
                if (! empty($image)) {
                    $variantRecord->images()->create([
                        ImageSchema::PRODUCT_ID => $record->{ProductSchema::ID},
                        ImageSchema::MEDIA_ID => $image[ImageSchema::MEDIA_ID],
                        ImageSchema::URL => $image[ImageSchema::URL],
                        ImageSchema::COLLECTION => ImageCollectionEnum::PHOTOS->value,
                    ]);
                }

                // The variant quantity is the stock level the admin manages;
                // mirror it into the inventory ledger the shop sells from.
                app(InventoryGatewayInterface::class)->upsertStock(
                    (int) $variantRecord->{VSchema::ID},
                    (int) $variant[VSchema::QUANTITY],
                );
            }

            // Variants are recreated with fresh ids on every save, so the old
            // ids' ledger rows are now orphans.
            app(InventoryGatewayInterface::class)->pruneOrphanedStocks();

            $record->attributeValues()->delete();
            foreach ($data[ProductAttributeValueSchema::REQ_ATTRIBUTE_VALUES] ?? [] as $attributeValue) {
                $record->attributeValues()->create($attributeValue);
            }

            // Transactional journal entry (durable with the mutation).
            app(SearchCursorManager::class)->append($record->{ProductSchema::ID});

            // Search indexing rides the product event (queued, afterCommit).
            event(ProductUpdatedEvent::fill($record->toArray()));

            return $record;
        })->load(
            [
                ProductSchema::RES_TRANSLATIONS,
                ProductSchema::RES_SEO,
                ProductSchema::RES_SHIPPING,
                ProductSchema::RES_VARIANTS.'.'.ProductSchema::RES_OPTION_VALUES,
                ProductSchema::RES_VARIANTS.'.'.VSchema::RES_IMAGES,
                ProductSchema::RES_CATEGORIES,
                ProductSchema::RES_BRAND,
                ProductSchema::RES_IMAGES,
                ProductSchema::RES_ATTRIBUTE_VALUES.'.'.ProductAttributeValueSchema::RES_ATTRIBUTE,
            ]
        );
    }

    /**
     * @param  array<string, mixed>  $data
     * @return list<int|string|null>
     */
    private function imageMediaIds(array $data): array
    {
        $ids = [];

        foreach ($data[ProductSchema::RES_IMAGES] ?? [] as $image) {
            $ids[] = $image[ImageSchema::MEDIA_ID] ?? null;
        }

        foreach ($data[ProductSchema::RES_VARIANTS] ?? [] as $variant) {
            $image = $variant[VSchema::RES_IMAGE] ?? null;
            $ids[] = $image[ImageSchema::MEDIA_ID] ?? null;
        }

        return $ids;
    }
}
