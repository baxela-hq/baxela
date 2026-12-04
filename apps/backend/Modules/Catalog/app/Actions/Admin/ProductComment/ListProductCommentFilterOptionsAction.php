<?php

namespace Modules\Catalog\Actions\Admin\ProductComment;

use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductComment;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\Product\ProductTranslationSchema;
use Modules\Catalog\Schemas\ProductComment\ProductCommentSchema as Schema;
use Modules\Core\Contracts\Gateways\User\UserGatewayInterface;
use Modules\Core\Models\Language;
use Modules\Core\Schemas\Language\LanguageSchema;

class ListProductCommentFilterOptionsAction
{
    public function __construct(private readonly UserGatewayInterface $userGateway) {}

    /**
     * @return array{
     *     users: list<array{id: int, name: string|null}>,
     *     products: list<array{id: int, translations: list<array{language: string, title: string|null}>}>,
     *     languages: list<array{id: int, code: string, name: string, native_name: string|null}>
     * }
     */
    public function handle(): array
    {
        $comments = ProductComment::query()
            ->select([Schema::USER_ID, Schema::PRODUCT_ID, Schema::LANGUAGE_ID])
            ->distinct()
            ->get();

        $userIds = $comments->pluck(Schema::USER_ID)
            ->filter()
            ->unique()
            ->sort()
            ->values();
        $userNames = $this->userGateway->getUserNamesByIds($userIds->all());
        $users = $userIds
            ->map(fn ($id): array => [
                'id' => (int) $id,
                'name' => $userNames[$id] ?? null,
            ])
            ->all();

        $productIds = $comments->pluck(Schema::PRODUCT_ID)->unique()->values();
        $products = Product::query()
            ->whereIn(ProductSchema::ID, $productIds)
            ->with(ProductSchema::RES_TRANSLATIONS)
            ->orderBy(ProductSchema::ID)
            ->get();
        $languageCodes = Language::query()
            ->pluck(LanguageSchema::CODE, LanguageSchema::ID)
            ->all();

        $languageIds = $comments->pluck(Schema::LANGUAGE_ID)
            ->filter()
            ->unique()
            ->sort()
            ->values();
        $languages = Language::query()
            ->whereIn(LanguageSchema::ID, $languageIds)
            ->orderBy(LanguageSchema::POSITION)
            ->orderBy(LanguageSchema::ID)
            ->get();

        return [
            'users' => $users,
            'products' => $products
                ->map(fn (Product $product): array => [
                    'id' => (int) $product->getKey(),
                    'translations' => $product->translations
                        ->map(fn (ProductTranslation $translation): array => [
                            'language' => $languageCodes[$translation->{ProductTranslationSchema::LANGUAGE_ID}] ?? '',
                            'title' => $translation->{ProductTranslationSchema::TITLE},
                        ])
                        ->values()
                        ->all(),
                ])
                ->all(),
            'languages' => $languages
                ->map(fn (Language $language): array => [
                    'id' => (int) $language->getKey(),
                    'code' => $language->{LanguageSchema::CODE},
                    'name' => $language->{LanguageSchema::NAME},
                    'native_name' => $language->{LanguageSchema::NATIVE_NAME},
                ])
                ->all(),
        ];
    }
}
