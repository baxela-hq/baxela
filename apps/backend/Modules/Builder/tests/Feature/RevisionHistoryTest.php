<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Auth\Models\User;
use Modules\Builder\Actions\Admin\PageType\SavePageTypeLayoutAction;
use Modules\Builder\Models\BuilderDocumentRevision;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function () {
    TestCase::defaultLanguage();
});

/**
 * @return array<string, mixed>
 */
function revisionHistoryPayload(int $revision, string $heading): array
{
    return [
        'revision' => $revision,
        'layout' => ['version' => 1, 'blocks' => [
            ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => $heading]],
        ]],
    ];
}

it('snapshots every publish and lists them newest first with authors', function () {
    $admin = $this->superAdminUser();
    $this->actingAs($admin);

    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), revisionHistoryPayload(0, 'First'))
        ->assertOk();
    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), revisionHistoryPayload(1, 'Second'))
        ->assertOk();

    $response = $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'))
        ->assertOk()
        ->assertJsonPath('data.revisions.0.revision', 2)
        ->assertJsonPath('data.revisions.0.author_id', $admin->getKey())
        ->assertJsonPath('data.revisions.1.revision', 1);

    expect($response->json('data.revisions.0.author_name'))->toBeString()->not->toBeEmpty()
        ->and($response->json('data.revisions.0.created_at'))->toBeString();
});

it('shows a snapshot and restores it as a new revision through the normal path', function () {
    $this->actingAs($this->superAdminUser());

    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), revisionHistoryPayload(0, 'First'))->assertOk();
    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), revisionHistoryPayload(1, 'Second'))->assertOk();

    $list = $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'))
        ->json('data.revisions');
    $firstId = collect($list)->firstWhere('revision', 1)['id'];

    $this->getJson($this->baseUrl('/admin/revisions/'.$firstId))
        ->assertOk()
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'First');

    $this->postJson($this->baseUrl('/admin/revisions/'.$firstId.'/restore'))
        ->assertOk()
        ->assertJsonPath('data.revision', 3);

    $this->getJson($this->baseUrl('/admin/page-types/product/layouts/en'))
        ->assertOk()
        ->assertJsonPath('data.layout.blocks.0.props.heading', 'First');

    // The snapshot itself is untouched; history now holds rev 1, 2, 3.
    $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'))
        ->assertJsonCount(3, 'data.revisions');
});

it('prunes snapshots to the latest twenty per document', function () {
    $action = app(SavePageTypeLayoutAction::class);
    $revision = 0;

    for ($i = 1; $i <= 25; $i++) {
        $result = $action->handle(
            'category',
            'en',
            LayoutDocument::fromJson((string) json_encode(revisionHistoryPayload($revision, 'V'.$i)['layout'])),
            $revision,
        );
        $revision = $result['revision'];
    }

    expect(BuilderDocumentRevision::query()->count())->toBe(20)
        ->and(BuilderDocumentRevision::query()->min('revision'))->toBe(6)
        ->and(BuilderDocumentRevision::query()->max('revision'))->toBe(25);
});

it('answers an empty history for never-published documents and 401s guests', function () {
    $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'))
        ->assertUnauthorized();

    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'))
        ->assertOk()
        ->assertJsonPath('data.document_id', null)
        ->assertJsonCount(0, 'data.revisions');
});

it('404s unknown revisions on show and restore', function () {
    $this->actingAs($this->superAdminUser());

    $this->getJson($this->baseUrl('/admin/revisions/999999'))->assertNotFound();
    $this->postJson($this->baseUrl('/admin/revisions/999999/restore'))->assertNotFound();
});

it('keeps histories tenant-isolated', function () {
    $a = $this->transferStore('revision-a');
    $b = $this->transferStore('revision-b');
    $asA = ['X-Tenant-Id' => (string) $a->getKey()];
    $asB = ['X-Tenant-Id' => (string) $b->getKey()];

    $this->actingAs($this->superAdminUser());
    $this->putJson($this->baseUrl('/admin/page-types/product/layouts/en'), revisionHistoryPayload(0, 'Mine'), $asA)
        ->assertOk();

    $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'), $asA)
        ->assertOk()
        ->assertJsonCount(1, 'data.revisions');

    $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'), $asB)
        ->assertOk()
        ->assertJsonCount(0, 'data.revisions');
});

it('derives permissions from the revision route names', function () {
    $viewer = User::factory()->active()->create();
    $this->withDefaultStoreMembership($viewer);
    $this->actingAs($viewer);

    $this->getJson($this->baseUrl('/admin/revisions?kind=page_type&type=product&language=en'))
        ->assertForbidden();
});
