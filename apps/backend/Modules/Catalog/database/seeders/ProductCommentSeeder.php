<?php

namespace Modules\Catalog\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Lang;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductComment;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\ProductComment\ProductCommentSchema as Schema;
use Modules\Catalog\Schemas\ProductComment\ProductCommentStatusEnum;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

class ProductCommentSeeder extends Seeder
{
    use SeedsDefaultTenant;

    private const array LOCALES = ['en', 'fa', 'de', 'fr', 'es', 'ar'];

    public function run(
        AccessGatewayInterface $accessGateway,
        CoreGatewayInterface $coreGateway,
    ): void {
        $this->inDefaultTenant(function () use ($accessGateway, $coreGateway): void {
            $userId = $accessGateway->adminUserIds()[0]
                ?? throw new \RuntimeException('Seeded product comments need an existing staff user.');
            $productId = Product::query()
                ->where(ProductSchema::IS_PUBLISHED, true)
                ->orderBy(ProductSchema::ID)
                ->value(ProductSchema::ID);

            if ($productId === null) {
                throw new \RuntimeException('No published product is available for comment seeding.');
            }

            foreach (self::LOCALES as $languageCode) {
                $languageId = $coreGateway->getLanguageIdByCode($languageCode)
                    ?? throw new \RuntimeException("No language record exists for [{$languageCode}].");
                $body = Lang::get('catalog::seeder.product_comment.body', [], $languageCode);

                if (! is_string($body) || trim($body) === '') {
                    throw new \RuntimeException("Missing product-comment seed translation for [{$languageCode}].");
                }

                $comment = ProductComment::query()->firstOrCreate(
                    [
                        Schema::PRODUCT_ID => (int) $productId,
                        Schema::USER_ID => $userId,
                        Schema::PARENT_ID => null,
                        Schema::BODY => $body,
                    ],
                    [
                        Schema::LANGUAGE_ID => $languageId,
                        Schema::RATING => 5,
                        Schema::STATUS => ProductCommentStatusEnum::APPROVED,
                    ],
                );

                if ($comment->{Schema::LANGUAGE_ID} === null) {
                    $comment->update([Schema::LANGUAGE_ID => $languageId]);
                }
            }
        });
    }
}
