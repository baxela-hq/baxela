<?php

namespace Modules\Content\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Lang;
use Modules\Content\Models\Post;
use Modules\Content\Models\PostComment;
use Modules\Content\Schemas\Post\PostSchema;
use Modules\Content\Schemas\Post\PostStatusEnum;
use Modules\Content\Schemas\PostComment\PostCommentSchema;
use Modules\Content\Schemas\PostComment\PostCommentStatusEnum;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

class PostCommentSeeder extends Seeder
{
    use SeedsDefaultTenant;

    private const array LOCALES = ['en', 'fa', 'de', 'fr', 'es', 'ar'];

    public function run(
        AccessGatewayInterface $accessGateway,
        CoreGatewayInterface $coreGateway,
    ): void {
        $this->inDefaultTenant(function () use ($accessGateway, $coreGateway): void {
            $userId = $accessGateway->adminUserIds()[0]
                ?? throw new \RuntimeException('Seeded post comments need an existing staff user.');
            $postId = Post::query()
                ->where(PostSchema::STATUS, PostStatusEnum::PUBLISHED->value)
                ->orderBy(PostSchema::ID)
                ->value(PostSchema::ID);

            if ($postId === null) {
                throw new \RuntimeException('No published post is available for comment seeding.');
            }

            foreach (self::LOCALES as $languageCode) {
                $languageId = $coreGateway->getLanguageIdByCode($languageCode)
                    ?? throw new \RuntimeException("No language record exists for [{$languageCode}].");
                $body = Lang::get('content::post_comment.body', [], $languageCode);

                if (! is_string($body) || trim($body) === '') {
                    throw new \RuntimeException("Missing post-comment seed translation for [{$languageCode}].");
                }

                $comment = PostComment::query()->firstOrCreate(
                    [
                        PostCommentSchema::POST_ID => (int) $postId,
                        PostCommentSchema::USER_ID => $userId,
                        PostCommentSchema::PARENT_ID => null,
                        PostCommentSchema::BODY => $body,
                    ],
                    [
                        PostCommentSchema::LANGUAGE_ID => $languageId,
                        PostCommentSchema::STATUS => PostCommentStatusEnum::APPROVED,
                    ],
                );

                if ($comment->{PostCommentSchema::LANGUAGE_ID} === null) {
                    $comment->update([PostCommentSchema::LANGUAGE_ID => $languageId]);
                }
            }
        });
    }
}
