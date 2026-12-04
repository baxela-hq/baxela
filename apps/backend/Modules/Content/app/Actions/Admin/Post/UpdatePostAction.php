<?php

namespace Modules\Content\Actions\Admin\Post;

use Illuminate\Support\Facades\DB;
use Modules\Content\Exceptions\Post\UpdateFailedException;
use Modules\Content\Models\Post;
use Modules\Content\Models\PostTranslation;
use Modules\Content\Schemas\Post\PostProductSchema;
use Modules\Content\Schemas\Post\PostSchema;
use Modules\Content\Schemas\Post\PostTranslationSchema as PTSchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;
use Modules\Core\Support\Slug;
use Throwable;

class UpdatePostAction
{
    use EnrichesPostProductsTrait;
    use FiltersPostSeoTrait;

    public function __construct(private readonly MediaGatewayInterface $media) {}

    /**
     * @throws UpdateFailedException|Throwable
     */
    public function handle(string $id, array $data): Post
    {
        $record = Post::query()->findOrFail($id);

        return MediaReferenceLocks::forIds(
            $this->media,
            [
                $record->{PostSchema::IMAGE_MEDIA_ID},
                $data[PostSchema::IMAGE_MEDIA_ID] ?? null,
            ],
            fn (): Post => $this->update($record, $data),
        );
    }

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws UpdateFailedException|Throwable
     */
    private function update(Post $record, array $data): Post
    {
        try {
            DB::beginTransaction();

            $record->update([
                PostSchema::STATUS => $data[PostSchema::STATUS],
                PostSchema::PUBLISHED_AT => $data[PostSchema::PUBLISHED_AT] ?? null,
                PostSchema::IMAGE_MEDIA_ID => $data[PostSchema::IMAGE_MEDIA_ID] ?? null,
                PostSchema::IMAGE_URL => $data[PostSchema::IMAGE_URL] ?? null,
            ]);
            $record->categories()->sync($data[PostSchema::RES_CATEGORIES] ?? []);

            $record->seo()->delete();
            foreach ($this->filterPostSeo($data[PostSchema::RES_SEO] ?? []) as $seo) {
                $record->seo()->create($seo);
            }

            $record->translations()->delete();
            foreach ($data[PostSchema::RES_TRANSLATIONS] as $translation) {
                $translation[PTSchema::SLUG] = Slug::unique(
                    $translation[PTSchema::SLUG],
                    PostTranslation::class,
                    PTSchema::SLUG,
                    [PTSchema::LANGUAGE_ID => $translation[PTSchema::LANGUAGE_ID]],
                );
                $record->translations()->create($translation);
            }

            $record->products()->delete();
            foreach ($data[PostSchema::RES_PRODUCTS] ?? [] as $productId) {
                $record->products()->create([PostProductSchema::PRODUCT_ID => $productId]);
            }

            DB::commit();
        } catch (Throwable $e) {
            DB::rollBack();
            report($e);
            throw new UpdateFailedException;
        }

        $record->load(PostSchema::RES_TRANSLATIONS, PostSchema::RES_CATEGORIES, PostSchema::RES_SEO, PostSchema::RES_PRODUCTS);
        $this->enrichWithProductSummaries($record);

        return $record;
    }
}
