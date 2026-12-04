<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Auth\Database\Seeders\AuthDatabaseSeeder;
use Modules\Auth\Models\User;
use Modules\Content\Database\Seeders\ContentDatabaseSeeder;
use Modules\Content\Models\Post;
use Modules\Content\Models\PostCategory;
use Modules\Content\Schemas\Post\PostSchema;
use Modules\Content\Schemas\Post\PostStatusEnum;
use Modules\Content\Schemas\Post\PostTranslationSchema as PTSchema;
use Modules\Content\Tests\Feature\HelperTrait;
use Modules\Core\Database\Seeders\CoreDatabaseSeeder;
use Modules\Core\Models\Language;
use Modules\Media\Database\Seeders\MediaDatabaseSeeder;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaSchema;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('seeds posts and post categories with translations', function () {
    $this->seed(CoreDatabaseSeeder::class);
    // The media seeders need a real staff actor (K6), not an implicit user 1.
    $this->seed(AuthDatabaseSeeder::class);
    // post cover photos upsert into the Content/Post media folder
    $this->seed(MediaDatabaseSeeder::class);
    $this->seed(ContentDatabaseSeeder::class);

    $posts = Post::query()->get();
    $categories = PostCategory::query()->get();

    // two categories and four posts come from the seeder lang files
    expect($posts)->toHaveCount(4)
        ->and($categories)->toHaveCount(2);

    $welcome = $posts->first(
        fn (Post $post) => $post->translations->pluck(PTSchema::SLUG)->contains('welcome-to-baxela')
    );
    expect($welcome)->not->toBeNull()
        ->and($welcome->{PostSchema::STATUS})->toBe(PostStatusEnum::PUBLISHED)
        // posts seed with a translation per ACTIVE language (6 since the
        // de/fr/es/ar locale expansion)
        ->and($welcome->translations)
        ->toHaveCount(Language::query()->where('is_active', true)->count())
        // the welcome post is attached to the news category
        ->and($welcome->categories()->count())->toBe(1)
        // each seeded post carries its cover photo on the public disk,
        // owned by one of the seeded staff accounts (K6)
        ->and($welcome->{PostSchema::IMAGE_URL})->toMatch('~^media/[1-9][0-9]*/[0-9a-f]{2}/[0-9a-f]{64}-[0-9A-HJKMNP-TV-Z]{26}\.jpg$~')
        ->and($welcome->{PostSchema::IMAGE_MEDIA_ID})->not->toBeNull();

    $mediaActorId = Media::query()
        ->whereKey($welcome->{PostSchema::IMAGE_MEDIA_ID})
        ->value(MediaSchema::USER_ID);

    expect(in_array($mediaActorId, User::query()->pluck('id')->all(), true))->toBeTrue();
});
