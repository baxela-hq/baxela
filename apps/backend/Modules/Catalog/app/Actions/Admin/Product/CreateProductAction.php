<?php

namespace Modules\Catalog\Actions\Admin\Product;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Modules\Catalog\Exceptions\Product\CreationFailedException;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Schemas\Image\ImageCollectionEnum;
use Modules\Catalog\Schemas\Image\ImageSchema;
use Modules\Catalog\Schemas\Product\ProductAttributeValueSchema;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\Product\ProductTranslationSchema as PTSchema;
use Modules\Catalog\Schemas\Variant\VariantSchema as VSchema;
use Modules\Catalog\Search\SearchCursorManager;
use Modules\Core\Contracts\Events\Catalog\ProductCreatedEvent;
use Modules\Core\Contracts\Gateways\Inventory\InventoryGatewayInterface;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Modules\Core\Support\Slug;
use Throwable;

class CreateProductAction
{
    use FiltersProductSeoTrait;

    public function __construct(private readonly MediaGatewayInterface $media) {}

    /**
     * @throws CreationFailedException|Throwable
     */
    /** @param  array<string, mixed>  $data */
    public function handle(array $data): Model
    {
        // Every attached image generation is locked before its reference
        // row is inserted; ids are ordered by the Core lock helper.
        return MediaReferenceLocks::forIds(
            $this->media,
            $this->imageMediaIds($data),
            fn (): Model => $this->create($data),
        );
    }

    /** @param  array<string, mixed>  $data */
    private function create(array $data): Model
    {
        try {
            DB::beginTransaction();

            $record = Product::query()->create($data);
            $record->categories()->attach($data[ProductSchema::RES_CATEGORIES]);

            if (isset($data[ProductSchema::RES_SHIPPING])) {
                $record->shipping()->create($data[ProductSchema::RES_SHIPPING]);
            }

            if (isset($data[ProductSchema::RES_IMAGES])) {
                foreach ($data[ProductSchema::RES_IMAGES] as $image) {
                    $record->images()->create($image);
                }
            }
            foreach ($data[ProductSchema::RES_TRANSLATIONS] as $translation) {
                $translation[PTSchema::SLUG] = Slug::unique(
                    $translation[PTSchema::SLUG],
                    ProductTranslation::class,
                    PTSchema::SLUG,
                    [PTSchema::LANGUAGE_ID => $translation[PTSchema::LANGUAGE_ID]],
                );
                $record->translations()->create($translation);
            }
            foreach ($this->filterProductSeo($data[ProductSchema::RES_SEO] ?? []) as $seo) {
                $record->seo()->create($seo);
            }
            foreach ($data[ProductSchema::RES_VARIANTS] as $variantInput) {
                $variant = $record->variants()->create($variantInput);
                // Simple products carry no option values; the key is only
                // required for variable products.
                if (! empty($variantInput[VSchema::REQ_OPTION_VALUE_IDS])) {
                    $variant->optionValues()->attach(array_values($variantInput[VSchema::REQ_OPTION_VALUE_IDS]));
                }

                // One optional photo per variant: a catalog_images row tied
                // to both the product and the fresh variant id.
                $image = $variantInput[VSchema::RES_IMAGE] ?? null;
                if (! empty($image)) {
                    $variant->images()->create([
                        ImageSchema::PRODUCT_ID => $record->{ProductSchema::ID},
                        ImageSchema::MEDIA_ID => $image[ImageSchema::MEDIA_ID],
                        ImageSchema::URL => $image[ImageSchema::URL],
                        ImageSchema::COLLECTION => ImageCollectionEnum::PHOTOS->value,
                    ]);
                }

                // The variant quantity is the stock level the admin manages;
                // mirror it into the inventory ledger the shop sells from.
                app(InventoryGatewayInterface::class)->upsertStock(
                    (int) $variant->{VSchema::ID},
                    (int) $variantInput[VSchema::QUANTITY],
                );
            }
            foreach ($data[ProductAttributeValueSchema::REQ_ATTRIBUTE_VALUES] ?? [] as $attributeValue) {
                $record->attributeValues()->create($attributeValue);
            }

            // Transactional journal entry (durable with the mutation —
            // review v9 F2): the search writer/recovery path resolves it.
            app(SearchCursorManager::class)->append($record->{ProductSchema::ID});

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new CreationFailedException;
        }

        $record = $record->fresh();

        // Search indexing rides the product event (listener is queued and
        // afterCommit; see Modules/Catalog/docs/search-indexing.md).
        event(ProductCreatedEvent::fill($record->toArray()));

        return $record->load(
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
