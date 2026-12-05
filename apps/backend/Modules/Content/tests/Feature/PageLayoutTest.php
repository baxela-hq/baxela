<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Content\Http\Controllers\Admin\Page\SavePageLayoutController;
use Modules\Content\Tests\Feature\HelperTrait;
use Modules\Content\Tests\Support\SpyMediaGateway;
use Modules\Content\Tests\Support\ThrowingRequest;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('shows revision 0 and a null layout when never saved', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();

    $this->getJson($this->baseUrl($this->layoutUrl((int) $page->getKey())))
        ->assertOk()
        ->assertJsonPath('data.revision', 0)
        ->assertJsonPath('data.layout', null);
});

it('saves and reloads a layout with identity (J10) and serves it publicly (J11)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $mediaId = SpyMediaGateway::generationMedia();
    $layout = $this->documentPayload([
        $this->heroBlock($mediaId),
        ['id' => 'g1', 'type' => 'product-grid', 'schemaVersion' => 1, 'props' => ['columns' => 2, 'products' => null]],
    ]);

    $this->putJson(
        $this->baseUrl($this->layoutUrl((int) $page->getKey())),
        ['revision' => 0, 'layout' => $layout]
    )->assertOk()->assertJsonPath('data.revision', 1);

    $shown = $this->getJson($this->baseUrl($this->layoutUrl((int) $page->getKey())))->assertOk();
    $expected = json_decode((string) json_encode($layout));
    $actual = json_decode((string) $shown->getContent())->data->layout;
    expect($actual)->toEqual($expected);

    $public = $this->getJson($this->baseUrl('/public/pages/'.$page->translations()->first()->slug))->assertOk();
    $publicLayout = json_decode((string) $public->getContent())->data->layout;
    expect($publicLayout)->toEqual($expected);
    expect(json_decode((string) $public->getContent())->data->media)->toHaveKey((string) $mediaId);
});

it('answers a stale revision with 409 (J17 envelope accepted)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();

    $this->putJson(
        $this->baseUrl($this->layoutUrl((int) $page->getKey())),
        ['revision' => 0, 'layout' => ['version' => 1, 'blocks' => []]]
    )->assertOk()->assertJsonPath('data.revision', 1);

    $this->putJson(
        $this->baseUrl($this->layoutUrl((int) $page->getKey())),
        ['revision' => 0, 'layout' => ['version' => 1, 'blocks' => []]]
    )->assertStatus(409)->assertJsonPath('code', 'builder.layout.conflict');
});

it('rejects malformed envelopes at the decoder (J16)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $url = $this->baseUrl($this->layoutUrl((int) $page->getKey()));

    $this->call('PUT', $url, [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'], 'not json')
        ->assertStatus(422)
        ->assertJsonPath('code', 'request.malformed_json');

    $this->call('PUT', $url, [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'], '[1,2]')
        ->assertStatus(422)
        ->assertJsonPath('code', 'request.malformed_json');
});

it('rejects a bad revision member before decoding (J19)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $url = $this->baseUrl($this->layoutUrl((int) $page->getKey()));
    $layout = '{"version":1,"blocks":[]}';

    foreach ([
        '{"layout":'.$layout.'}',
        '{"revision":"7","layout":'.$layout.'}',
        '{"revision":-1,"layout":'.$layout.'}',
        '{"revision":1.5,"layout":'.$layout.'}',
    ] as $body) {
        $response = $this->call('PUT', $url, [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'], $body);
        $response->assertStatus(422);
        expect($response->json('errors'))->toContain('request.revision');
    }

    $this->getJson($url)->assertOk()->assertJsonPath('data.revision', 0);
});

it('never uses the framework associative helpers on layout endpoints (J20)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $mediaId = SpyMediaGateway::generationMedia();

    $body = (string) json_encode([
        'revision' => 0,
        'layout' => $this->documentPayload([$this->heroBlock($mediaId)]),
    ]);

    $request = ThrowingRequest::create(
        '/api/v1/content'.$this->layoutUrl((int) $page->getKey(), 'en'),
        'PUT',
        [],
        [],
        [],
        ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json'],
        $body
    );

    $controller = app(SavePageLayoutController::class);
    $response = $controller((string) $page->getKey(), 'en', $request);

    expect($response->resource['revision'])->toBe(1);
});

it('updates publish status through the dedicated endpoint', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();

    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey().'/status'), ['status' => 'draft'])
        ->assertOk()
        ->assertJsonPath('data.status', 'draft');

    $this->patchJson($this->baseUrl('/admin/pages/'.$page->getKey().'/status'), ['status' => 'bogus'])
        ->assertStatus(422);
});

it('404s unknown languages and languages without a translation', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();

    $this->getJson($this->baseUrl($this->layoutUrl((int) $page->getKey(), 'zz')))->assertStatus(404);
    $this->getJson($this->baseUrl($this->layoutUrl((int) $page->getKey(), 'fa')))->assertStatus(404);
    $this->getJson($this->baseUrl($this->layoutUrl(999999)))->assertStatus(404);
});

it('keeps probe empties identical over HTTP in both directions (J18 page half)', function () {
    $this->actingAs($this->superAdminUser());
    $page = $this->makePageWithTranslation();
    $this->app->instance(LayoutGatewayInterface::class, $this->contentProbeGateway());
    $this->app->instance(LayoutMediaReferences::class, $this->contentProbeMediaReferences());

    $layout = ['version' => 1, 'blocks' => [[
        'id' => 'probe1', 'type' => 'identity-probe', 'schemaVersion' => 1,
        'props' => ['box' => new stdClass, 'tags' => [], 'items' => [new stdClass, new stdClass]],
    ]]];

    $put = $this->putJson(
        $this->baseUrl($this->layoutUrl((int) $page->getKey())),
        ['revision' => 0, 'layout' => $layout]
    )->assertOk();

    $expected = json_decode((string) json_encode($layout));
    $this->assertJsonIdentical($expected, json_decode((string) $put->getContent())->data->layout);

    $shown = json_decode((string) $this->getJson($this->baseUrl($this->layoutUrl((int) $page->getKey())))->assertOk()->getContent())->data->layout;
    $this->assertJsonIdentical($expected, $shown);
});
