<?php

namespace Modules\Content\Actions\Admin\PostComment;

use Modules\Content\Models\Post;
use Modules\Content\Models\PostComment;
use Modules\Content\Models\PostTranslation;
use Modules\Content\Schemas\Post\PostSchema;
use Modules\Content\Schemas\Post\PostTranslationSchema;
use Modules\Content\Schemas\PostComment\PostCommentSchema as Schema;
use Modules\Core\Contracts\Gateways\User\UserGatewayInterface;
use Modules\Core\Models\Language;
use Modules\Core\Schemas\Language\LanguageSchema;

class ListPostCommentFilterOptionsAction
{
    public function __construct(private readonly UserGatewayInterface $userGateway) {}

    /**
     * @return array{
     *     users: list<array{id: int, name: string|null}>,
     *     posts: list<array{id: int, translations: list<array{language: string, title: string|null}>}>
     * }
     */
    public function handle(): array
    {
        $comments = PostComment::query()
            ->select([Schema::USER_ID, Schema::POST_ID])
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

        $postIds = $comments->pluck(Schema::POST_ID)->unique()->values();
        $posts = Post::query()
            ->whereIn(PostSchema::ID, $postIds)
            ->with(PostSchema::RES_TRANSLATIONS)
            ->orderBy(PostSchema::ID)
            ->get();
        $languageCodes = Language::query()
            ->pluck(LanguageSchema::CODE, LanguageSchema::ID)
            ->all();

        return [
            'users' => $users,
            'posts' => $posts
                ->map(fn (Post $post): array => [
                    'id' => (int) $post->getKey(),
                    'translations' => $post->translations
                        ->map(fn (PostTranslation $translation): array => [
                            'language' => $languageCodes[$translation->{PostTranslationSchema::LANGUAGE_ID}] ?? '',
                            'title' => $translation->{PostTranslationSchema::TITLE},
                        ])
                        ->values()
                        ->all(),
                ])
                ->all(),
        ];
    }
}
