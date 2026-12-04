<?php

namespace Modules\Content\Actions\Admin\Post;

use Illuminate\Support\Facades\DB;
use Modules\Content\Exceptions\Post\CreationFailedException;
use Modules\Content\Models\Post;
use Modules\Content\Models\PostTranslation;
use Modules\Content\Schemas\Post\PostProductSchema;
use Modules\Content\Schemas\Post\PostSchema;
use Modules\Content\Schemas\Post\PostTranslationSchema as PTSchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Modules\Core\Support\Slug;
use Throwable;

class CreatePostAction
{
    use EnrichesPostProductsTrait;
    use FiltersPostSeoTrait;

    public function __construct(private readonly MediaGatewayInterface $media) {}

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws CreationFailedException|Throwable
     */
    public function handle(array $data): Post
    {
        return MediaReferenceLocks::forIds(
            $this->media,
            [$data[PostSchema::IMAGE_MEDIA_ID] ?? null],
            fn (): Post => $this->create($data),
        );
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws CreationFailedException|Throwable
     */
    private function create(array $data): Post
    {
        try {
            DB::beginTransaction();

            $record = Post::query()->create([
                PostSchema::STATUS => $data[PostSchema::STATUS],
                PostSchema::PUBLISHED_AT => $data[PostSchema::PUBLISHED_AT] ?? null,
                PostSchema::IMAGE_MEDIA_ID => $data[PostSchema::IMAGE_MEDIA_ID] ?? null,
                PostSchema::IMAGE_URL => $data[PostSchema::IMAGE_URL] ?? null,
            ]);
            $record->categories()->attach($data[PostSchema::RES_CATEGORIES] ?? []);

            foreach ($data[PostSchema::RES_TRANSLATIONS] as $translation) {
                $translation[PTSchema::SLUG] = Slug::unique(
                    $translation[PTSchema::SLUG],
                    PostTranslation::class,
                    PTSchema::SLUG,
                    [PTSchema::LANGUAGE_ID => $translation[PTSchema::LANGUAGE_ID]],
                );
                $record->translations()->create($translation);
            }

            foreach ($this->filterPostSeo($data[PostSchema::RES_SEO] ?? []) as $seo) {
                $record->seo()->create($seo);
            }

            foreach ($data[PostSchema::RES_PRODUCTS] ?? [] as $productId) {
                $record->products()->create([PostProductSchema::PRODUCT_ID => $productId]);
            }

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new CreationFailedException;
        }

        $record = $record->refresh();

        $record->load(PostSchema::RES_TRANSLATIONS, PostSchema::RES_CATEGORIES, PostSchema::RES_SEO, PostSchema::RES_PRODUCTS);
        $this->enrichWithProductSummaries($record);

        return $record;
    }
}
