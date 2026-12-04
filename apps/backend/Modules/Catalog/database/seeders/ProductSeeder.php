<?php

namespace Modules\Catalog\Database\Seeders;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Lang;
use Modules\Catalog\Actions\Admin\Product\CreateProductAction;
use Modules\Catalog\Exceptions\Product\CreationFailedException;
use Modules\Catalog\Models\Attribute;
use Modules\Catalog\Models\AttributeValueTranslation;
use Modules\Catalog\Models\BrandTranslation;
use Modules\Catalog\Models\CategoryTranslation;
use Modules\Catalog\Models\OptionValueTranslation;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductAttributeValue;
use Modules\Catalog\Models\ProductSeoTranslation;
use Modules\Catalog\Models\ProductShipping;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Models\Variant;
use Modules\Catalog\Schemas\Attribute\AttributeSchema;
use Modules\Catalog\Schemas\Attribute\AttributeTypeEnum;
use Modules\Catalog\Schemas\AttributeValue\AttributeValueSchema;
use Modules\Catalog\Schemas\AttributeValue\AttributeValueTranslationSchema as AVTSchema;
use Modules\Catalog\Schemas\Brand\BrandTranslationSchema;
use Modules\Catalog\Schemas\Category\CategoryProductSchema;
use Modules\Catalog\Schemas\Category\CategoryTranslationSchema;
use Modules\Catalog\Schemas\Image\ImageCollectionEnum;
use Modules\Catalog\Schemas\Image\ImageSchema;
use Modules\Catalog\Schemas\Module;
use Modules\Catalog\Schemas\OptionValue\OptionValueTranslationSchema as OVTSchema;
use Modules\Catalog\Schemas\Product\ProductAttributeValueSchema as PAVSchema;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\Product\ProductSeoTranslationSchema as PSTSchema;
use Modules\Catalog\Schemas\Product\ProductStatusEnum;
use Modules\Catalog\Schemas\Product\ProductTranslationSchema as PTSchema;
use Modules\Catalog\Schemas\Variant\VariantSchema;
use Modules\Catalog\Search\SearchCursorManager;
use Modules\Catalog\Search\SearchMutationGate;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Schemas\Language\LanguageSchema;
use Throwable;

class ProductSeeder extends Seeder
{
    private CoreGatewayInterface $coreGateway;

    private MediaGatewayInterface $mediaGateway;

    private int $productFolderId;

    /** Explicit media owner for unattended seeding (K6). */
    private int $actorId;

    private string $masterLang = 'en';

    /** @var array<string, int|null> */
    private array $languageIds = [];

    /** @var array<string, Attribute|null> */
    private array $attributes = [];

    /** @var array<int, array<string, int>> */
    private array $attributeValueIds = [];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->mediaGateway = App::make(MediaGatewayInterface::class);
        $ids = app(AccessGatewayInterface::class)->adminUserIds();
        $this->actorId = $ids[0] ?? throw new \RuntimeException('Seeded media needs an existing staff actor.');

        $productFolderId = $this->mediaGateway->getFolderIdByPath('Catalog/Product');
        if ($productFolderId === null) {
            $this->command->error('Folder Catalog/Product not found.');
            $this->command->error('Run this seeder after running the media seeder.');

            return;
        }
        $this->productFolderId = $productFolderId;

        $this->coreGateway = App::make(CoreGatewayInterface::class);
        $moduleKey = Module::NAME_LOWER.'::seeder.products';

        $langs = $this->coreGateway->getActiveLanguages()->pluck(LanguageSchema::CODE)->toArray();

        $data = [];
        foreach ($langs as $lang) {
            $data[$lang] = Lang::get($moduleKey, [], $lang) ?? [];
        }

        if (in_array('en', $langs, true)) {
            $this->masterLang = 'en';
        } else {
            $this->masterLang = $langs[0] ?? 'en';
        }
        $products = $data[$this->masterLang];

        Model::reguard();

        // Seeding touches the products/variants tables — the search
        // mutation gate applies here too (a concurrent cutover must not
        // miss seeder writes), and the wipe journals every removed
        // product id so the index follows the database.
        app(SearchMutationGate::class)->enter();

        try {
            DB::transaction(function () use ($products, $data, $langs): void {
                ProductSeoTranslation::query()->delete();
                ProductTranslation::query()->delete();
                ProductShipping::query()->delete();
                ProductAttributeValue::query()->delete();
                Variant::query()->delete();
                // The pivot carries no tenant column: scope the wipe through
                // the scoped product ids so one store cannot wipe another's
                // category links (§4.3 layer 0).
                DB::table(CategoryProductSchema::TABLE)
                    ->whereIn(
                        CategoryProductSchema::PRODUCT_ID,
                        Product::query()->select(ProductSchema::ID),
                    )
                    ->delete();

                foreach (Product::withTrashed()->get() as $product) {
                    app(SearchCursorManager::class)->append($product->id);
                }

                Product::query()->delete();

                $this->generate($products, $data, $langs);
            });
        } finally {
            app(SearchMutationGate::class)->exit();
        }
    }

    /**
     * @param  array<string, array{type: string, categories: array<string, mixed>, variants: array<string, mixed>, translations?: array<string, mixed>}>  $products
     * @param  array<string, array<string, array{translations?: array<string, mixed>}>>  $data
     * @param  array<int, string>  $langs
     * @param  array<string, mixed>  $products
     * @param  array<string, mixed>  $data
     * @param  array<string, mixed>  $langs
     *
     * @throws CreationFailedException
     * @throws Throwable
     */
    private function generate(array $products, array $data, array $langs): void
    {
        $languageId = $this->languageId($this->masterLang);

        if (is_null($languageId)) {
            return;
        }

        foreach ($products as $slug => $product) {
            $categoryIds = CategoryTranslation::query()
                ->whereIn(CategoryTranslationSchema::SLUG, $product[ProductSchema::RES_CATEGORIES])
                ->distinct()
                ->pluck(CategoryTranslationSchema::CATEGORY_ID)
                ->toArray();

            $brandId = isset($product['brand'])
                ? BrandTranslation::query()
                    ->where(BrandTranslationSchema::SLUG, $product['brand'])
                    ->value(BrandTranslationSchema::BRAND_ID)
                : null;

            $variants = array_map(function ($variant) {
                $variant[VariantSchema::QUANTITY] = rand(5, 15);

                $variant[VariantSchema::REQ_OPTION_VALUE_IDS] = OptionValueTranslation::query()
                    ->whereIn(OVTSchema::SLUG, array_values($variant['option_values']))
                    ->distinct()
                    ->pluck(OVTSchema::OPTION_VALUE_ID)
                    ->toArray();

                return $variant;
            }, $product[ProductSchema::RES_VARIANTS]);

            $translations = [];
            $seo = [];

            foreach ($langs as $lang) {
                foreach ($data[$lang][$slug]['translations'] ?? [] as $translation) {
                    $translations[] = [
                        PTSchema::LANGUAGE_ID => $this->languageId($lang),
                        PTSchema::TITLE => $translation[PTSchema::TITLE],
                        PTSchema::SLUG => $translation[PTSchema::SLUG] ?? $slug,
                        PTSchema::DESCRIPTION => $translation[PTSchema::DESCRIPTION] ?? null,
                        PTSchema::CONTENT => $translation[PTSchema::CONTENT] ?? null,
                    ];

                    if (isset($translation['seo'])) {
                        $seo[] = [
                            PSTSchema::LANGUAGE_ID => $this->languageId($lang),
                            PSTSchema::META_TITLE => $translation['seo'][PSTSchema::META_TITLE] ?? null,
                            PSTSchema::META_DESCRIPTION => $translation['seo'][PSTSchema::META_DESCRIPTION] ?? null,
                        ];
                    }
                }
            }

            $payload = [
                ProductSchema::TYPE => $product[ProductSchema::TYPE],
                ProductSchema::STATUS => ProductStatusEnum::IN_STOCK,
                ProductSchema::IS_PUBLISHED => true,
                ProductSchema::BRAND_ID => $brandId,
                ProductSchema::RES_CATEGORIES => $categoryIds,
                ProductSchema::RES_IMAGES => $this->imagesFor((string) $slug),
                ProductSchema::RES_VARIANTS => $variants,
                ProductSchema::RES_TRANSLATIONS => $translations,
                ProductSchema::RES_SEO => $seo,
            ];

            if (isset($product[ProductSchema::RES_SHIPPING])) {
                $payload[ProductSchema::RES_SHIPPING] = $product[ProductSchema::RES_SHIPPING];
            }

            if (isset($product[ProductSchema::RES_ATTRIBUTES])) {
                $payload[PAVSchema::REQ_ATTRIBUTE_VALUES] = $this->resolveAttributeValues(
                    $product[ProductSchema::RES_ATTRIBUTES],
                    $languageId,
                );
            }

            app(CreateProductAction::class)->handle($payload);
        }
    }

    /**
     * Publish the product's seeded photos on the public disk and return
     * their catalog image rows. Photos live next to this seeder, keyed by
     * product slug — `{slug}.jpg` is the primary shot, `{slug}-2.jpg` (and
     * so on) are additional gallery photos — so seeding stays reproducible
     * without network access.
     *
     * @return array<int, array<string, mixed>>
     */
    private function imagesFor(string $slug): array
    {
        $directory = __DIR__.'/media/products';
        $extras = glob($directory.'/'.$slug.'-*.jpg') ?: [];
        natsort($extras);
        $sources = array_merge(
            file_exists($directory.'/'.$slug.'.jpg') ? [$directory.'/'.$slug.'.jpg'] : [],
            $extras,
        );

        $rows = [];
        foreach ($sources as $position => $source) {
            $filename = basename($source);
            $path = 'catalog/products/'.$filename;

            // catalog_images.media_id is NOT NULL, so every image row needs
            // a media record; the media gateway registers the seeded photo
            // idempotently — keeping the media id stable across re-seeds —
            // and files it under the Catalog/Product media folder.
            $media = $this->mediaGateway->upsertLocal($source, $path, $this->productFolderId, $this->actorId);

            $rows[] = [
                ImageSchema::MEDIA_ID => (int) $media?->id,
                // §6.4: the row stores a relative key; the storefront
                // renders the host later (Phase 6).
                ImageSchema::URL => $media !== null ? ($media->path ?? $media->url) : null,
                ImageSchema::COLLECTION => ImageCollectionEnum::PHOTOS->value,
                ImageSchema::POSITION => $position + 1,
            ];
        }

        return $rows;
    }

    /**
     * @param  array<int, array{code: string, value: mixed}>  $attributes
     * @return array<int, array<string, mixed>>
     */
    private function resolveAttributeValues(array $attributes, int $languageId): array
    {
        $rows = [];

        foreach ($attributes as $item) {
            $code = $item[AttributeSchema::CODE];

            if (! array_key_exists($code, $this->attributes)) {
                $this->attributes[$code] = Attribute::query()
                    ->where(AttributeSchema::CODE, $code)
                    ->first();
            }

            $attribute = $this->attributes[$code];

            if (is_null($attribute)) {
                continue;
            }

            $row = [
                PAVSchema::ATTRIBUTE_ID => $attribute->{AttributeSchema::ID},
                PAVSchema::ATTRIBUTE_VALUE_ID => null,
                PAVSchema::TEXT_VALUE => null,
                PAVSchema::NUMBER_VALUE => null,
                PAVSchema::BOOLEAN_VALUE => null,
            ];

            switch ($attribute->{AttributeSchema::DATA_TYPE}) {
                case AttributeTypeEnum::BOOLEAN:
                    $row[PAVSchema::BOOLEAN_VALUE] = (bool) $item['value'];

                    break;

                case AttributeTypeEnum::NUMBER:
                    $row[PAVSchema::NUMBER_VALUE] = $item['value'];

                    break;

                case AttributeTypeEnum::SELECT:
                case AttributeTypeEnum::MULTISELECT:
                    $row[PAVSchema::ATTRIBUTE_VALUE_ID] = $this->resolveAttributeValueId(
                        $attribute->{AttributeSchema::ID},
                        $item['value'],
                        $languageId,
                    );

                    break;

                default:
                    $row[PAVSchema::TEXT_VALUE] = $item['value'];

                    break;
            }

            $rows[] = $row;
        }

        return $rows;
    }

    private function resolveAttributeValueId(int $attributeId, string $title, int $languageId): ?int
    {
        if (! isset($this->attributeValueIds[$attributeId])) {
            $this->attributeValueIds[$attributeId] = AttributeValueTranslation::query()
                ->where(AVTSchema::LANGUAGE_ID, $languageId)
                ->whereIn(AVTSchema::ATTRIBUTE_VALUE_ID, function ($query) use ($attributeId) {
                    $query->select(AttributeValueSchema::ID)
                        ->from(AttributeValueSchema::TABLE)
                        ->where(AttributeValueSchema::ATTRIBUTE_ID, $attributeId);
                })
                ->pluck(AVTSchema::ATTRIBUTE_VALUE_ID, AVTSchema::TITLE)
                ->toArray();
        }

        return $this->attributeValueIds[$attributeId][$title] ?? null;
    }

    private function languageId(string $code): ?int
    {
        if (! array_key_exists($code, $this->languageIds)) {
            $this->languageIds[$code] = $this->coreGateway->getLanguageIdByCode($code);
        }

        return $this->languageIds[$code];
    }
}
