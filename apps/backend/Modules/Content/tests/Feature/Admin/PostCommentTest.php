<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Modules\Auth\Models\User;
use Modules\Content\Models\Post;
use Modules\Content\Models\PostComment;
use Modules\Content\Schemas\PostComment\PostCommentSchema;
use Modules\Content\Schemas\PostComment\PostCommentStatusEnum;
use Modules\Content\Tests\Feature\HelperTrait;
use Modules\Core\Contracts\Events\Content\PostCommentApprovedEvent;
use Modules\Core\Models\Language;
use Modules\Core\Schemas\Language\LanguageSchema;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

function commentablePost(): Post
{
    TestCase::defaultLanguage();

    return Post::factory()->create(['status' => 'published']);
}

it('moderates a pending comment by updating its status', function () {
    $this->actingAs($this->superAdminUser());
    $post = commentablePost();

    $comment = PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::USER_ID => User::factory()->create()->id,
        PostCommentSchema::STATUS => PostCommentStatusEnum::PENDING,
    ]);

    $this->patchJson($this->baseUrl('/admin/post-comments/'.$comment->id), [
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::PARENT_ID => null,
        PostCommentSchema::BODY => $comment->{PostCommentSchema::BODY},
        PostCommentSchema::STATUS => 'approved',
    ])->assertOk();

    expect($comment->fresh()->{PostCommentSchema::STATUS})->toBe(PostCommentStatusEnum::APPROVED);
});

it('raises the approved event only when a comment first becomes approved', function () {
    Event::fake([PostCommentApprovedEvent::class]);
    $this->actingAs($this->superAdminUser());
    $post = commentablePost();

    $comment = PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::USER_ID => User::factory()->create()->id,
        PostCommentSchema::STATUS => PostCommentStatusEnum::PENDING,
    ]);

    $payload = [
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::PARENT_ID => null,
        PostCommentSchema::BODY => $comment->{PostCommentSchema::BODY},
        PostCommentSchema::STATUS => 'approved',
    ];

    $this->patchJson($this->baseUrl('/admin/post-comments/'.$comment->id), $payload)->assertOk();

    Event::assertDispatched(PostCommentApprovedEvent::class, fn (PostCommentApprovedEvent $event) => $event->id === $comment->id
        && $event->post_id === $post->id
        && $event->status === 'approved');

    // re-saving an already-approved comment must not notify the author again
    $this->patchJson($this->baseUrl('/admin/post-comments/'.$comment->id), $payload)->assertOk();

    Event::assertDispatchedTimes(PostCommentApprovedEvent::class, 1);
});

it('filters the comment list by status and post', function () {
    $this->actingAs($this->superAdminUser());
    $post = commentablePost();
    $otherPost = commentablePost();

    PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::STATUS => PostCommentStatusEnum::PENDING,
    ]);
    PostComment::factory()->create([
        PostCommentSchema::POST_ID => $otherPost->id,
        PostCommentSchema::STATUS => PostCommentStatusEnum::APPROVED,
    ]);

    $response = $this->getJson($this->baseUrl('/admin/post-comments').'?filter[status]=approved')
        ->assertOk();

    expect($response->json('data'))->toHaveCount(1)
        ->and($response->json('data.0.status'))->toBe('approved');

    $response = $this->getJson($this->baseUrl('/admin/post-comments').'?filter[post_id]='.$post->id)
        ->assertOk();

    expect($response->json('data'))->toHaveCount(1)
        ->and($response->json('data.0.post_id'))->toBe($post->id);
});

it('filters comments by user and includes user and post selector options', function () {
    $this->actingAs($this->superAdminUser());
    $post = commentablePost();
    $firstUser = User::factory()->create();
    $secondUser = User::factory()->create();

    PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::USER_ID => $firstUser->id,
    ]);
    PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::USER_ID => $secondUser->id,
    ]);

    $response = $this->getJson(
        $this->baseUrl('/admin/post-comments').'?filter[user_id]='.$firstUser->id.','.$secondUser->id
    )->assertOk();

    /** @var list<array{id: int, name: string|null}> $userOptions */
    $userOptions = $response->json('filter_options.users');
    /** @var list<array{id: int, translations: list<array{language: string, title: string|null}>}> $postOptions */
    $postOptions = $response->json('filter_options.posts');

    expect($response->json('data'))->toHaveCount(2)
        ->and(array_column($userOptions, 'id'))
        ->toContain($firstUser->id, $secondUser->id)
        ->and(array_column($postOptions, 'id'))
        ->toContain($post->id);
});

it('filters comments by language and includes language selector options', function () {
    $this->actingAs($this->superAdminUser());
    $post = commentablePost();
    $english = TestCase::defaultLanguage();
    $persian = Language::query()->create([
        LanguageSchema::LOCALE => 'fa',
        LanguageSchema::NAME => 'Persian',
        LanguageSchema::NATIVE_NAME => 'فارسی',
        LanguageSchema::CODE => 'fa',
        LanguageSchema::CODE3 => 'fas',
        LanguageSchema::IS_RTL => true,
        LanguageSchema::IS_ACTIVE => false,
        LanguageSchema::IS_DEFAULT => false,
    ]);

    PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::LANGUAGE_ID => $english->id,
    ]);
    PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::LANGUAGE_ID => $persian->id,
    ]);

    $response = $this->getJson(
        $this->baseUrl('/admin/post-comments').'?filter[language_id]='.$persian->id
    )->assertOk();

    $response->assertJsonFragment(['id' => $english->id, 'code' => 'en'])
        ->assertJsonFragment(['id' => $persian->id, 'code' => 'fa']);

    expect($response->json('data'))->toHaveCount(1)
        ->and($response->json('data.0.language_id'))->toBe($persian->id);
});

it('creates an admin reply that is approved immediately', function () {
    $admin = $this->superAdminUser();
    $this->actingAs($admin);
    $post = commentablePost();
    $persian = Language::query()->create([
        LanguageSchema::LOCALE => 'fa',
        LanguageSchema::NAME => 'Persian',
        LanguageSchema::NATIVE_NAME => 'فارسی',
        LanguageSchema::CODE => 'fa',
        LanguageSchema::CODE3 => 'fas',
        LanguageSchema::IS_RTL => true,
        LanguageSchema::IS_ACTIVE => false,
        LanguageSchema::IS_DEFAULT => false,
    ]);

    $parent = PostComment::factory()->create([
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::LANGUAGE_ID => $persian->id,
        PostCommentSchema::STATUS => PostCommentStatusEnum::APPROVED,
    ]);

    $replyId = $this->postJson($this->baseUrl('/admin/post-comments'), [
        PostCommentSchema::POST_ID => $post->id,
        PostCommentSchema::PARENT_ID => $parent->id,
        PostCommentSchema::BODY => 'Official reply',
        PostCommentSchema::STATUS => null,
    ])->assertCreated()->json('data.id');

    $reply = PostComment::query()->find($replyId);

    expect($reply->{PostCommentSchema::STATUS})->toBe(PostCommentStatusEnum::APPROVED)
        ->and((int) $reply->{PostCommentSchema::USER_ID})->toBe($admin->id)
        ->and((int) $reply->{PostCommentSchema::LANGUAGE_ID})->toBe($persian->id);
});
