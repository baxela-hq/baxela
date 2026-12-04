<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Auth\Models\User;
use Modules\Content\Models\Post;
use Modules\Content\Models\PostComment;
use Modules\Content\Schemas\PostComment\PostCommentSchema;
use Modules\Content\Schemas\PostComment\PostCommentStatusEnum;
use Modules\Content\Tests\Feature\HelperTrait;
use Modules\Core\Models\Language;
use Modules\Core\Schemas\Language\LanguageSchema;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('lets an authenticated user comment on a post, stored as pending', function () {
    $language = TestCase::defaultLanguage();
    $user = User::factory()->create();
    $this->actingAs($user);
    $post = Post::factory()->create(['status' => 'published']);

    $response = $this->postJson($this->baseUrl('/user/posts/'.$post->id.'/comments'), [
        PostCommentSchema::BODY => 'Great article!',
        PostCommentSchema::PARENT_ID => null,
    ])->assertCreated();

    $comment = PostComment::query()->find($response->json('data.id'));

    expect($comment)->not->toBeNull()
        ->and($comment->{PostCommentSchema::BODY})->toBe('Great article!')
        ->and((int) $comment->{PostCommentSchema::USER_ID})->toBe($user->id)
        ->and((int) $comment->{PostCommentSchema::LANGUAGE_ID})->toBe($language->id)
        // moderation gate: nothing is public until an admin approves
        ->and($comment->{PostCommentSchema::STATUS})->toBe(PostCommentStatusEnum::PENDING);
});

it('stores the requested locale for a root comment and inherits it for replies', function () {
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
    $english = TestCase::defaultLanguage();
    $user = User::factory()->create();
    $this->actingAs($user);
    $post = Post::factory()->create(['status' => 'published']);

    $parentId = $this->postJson($this->baseUrl('/user/posts/'.$post->id.'/comments'), [
        PostCommentSchema::BODY => 'Persian root comment',
        PostCommentSchema::PARENT_ID => null,
    ], ['Accept-Language' => 'fa-IR,fa;q=0.9'])
        ->assertCreated()
        ->json('data.id');

    $parent = PostComment::query()->findOrFail($parentId);

    expect((int) $parent->{PostCommentSchema::LANGUAGE_ID})->toBe($persian->id);

    $replyId = $this->postJson($this->baseUrl('/user/posts/'.$post->id.'/comments'), [
        PostCommentSchema::BODY => 'Reply in the parent language',
        PostCommentSchema::PARENT_ID => $parent->id,
    ], ['Accept-Language' => 'en'])
        ->assertCreated()
        ->json('data.id');

    expect((int) PostComment::query()->findOrFail($replyId)->{PostCommentSchema::LANGUAGE_ID})
        ->toBe($persian->id)
        ->and($english->id)->not->toBe($persian->id);
});

it('rejects guest comments with 401', function () {
    $post = Post::factory()->create(['status' => 'published']);

    $this->postJson($this->baseUrl('/user/posts/'.$post->id.'/comments'), [
        PostCommentSchema::BODY => 'Great article!',
        PostCommentSchema::PARENT_ID => null,
    ])->assertStatus(401);
});

it('rejects an invalid comment payload', function () {
    $this->actingAs(User::factory()->create());
    $post = Post::factory()->create(['status' => 'published']);

    $this->postJson($this->baseUrl('/user/posts/'.$post->id.'/comments'), [
        PostCommentSchema::BODY => null,
        PostCommentSchema::PARENT_ID => null,
    ])->assertStatus(422)->assertJsonPath('code', 'http.422');

    expect(PostComment::count())->toBe(0);
});

it('rejects a parent comment from another post', function () {
    TestCase::defaultLanguage();
    $this->actingAs(User::factory()->create());

    $post = Post::factory()->create(['status' => 'published']);
    $otherPost = Post::factory()->create(['status' => 'published']);

    $parent = PostComment::factory()->create([
        PostCommentSchema::POST_ID => $otherPost->id,
        PostCommentSchema::STATUS => PostCommentStatusEnum::APPROVED,
    ]);

    $this->postJson($this->baseUrl('/user/posts/'.$post->id.'/comments'), [
        PostCommentSchema::BODY => 'Reply attempt',
        PostCommentSchema::PARENT_ID => $parent->id,
    ])->assertStatus(400)->assertJsonPath('code', 'content.post_comment.invalid_parent');
});
