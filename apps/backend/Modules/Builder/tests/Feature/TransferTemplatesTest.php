<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Transfer\TransferRemapInterface;
use Modules\Core\Contracts\Gateways\Transfer\TransferStrategyEnum;
use Modules\Core\Support\Transfer\InstallationIdentity;
use Modules\Core\Support\Transfer\TransferEnvelopeSignature;
use Modules\Core\Support\Transfer\TransferFormat;
use Tests\TestCase;

/**
 * BuilderTransfer (plan §7.4): templates travel in their own section,
 * matched by name, replayed through the template actions, with the
 * same three-case layout rule and store-scoped thumbnail/media
 * resolution as page layouts. The media cases run for template
 * thumbnails exactly as for layout images (§12).
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function (): void {
    TestCase::defaultLanguage();
    $this->actingAs($this->superAdminUser());
});

it('round-trips a template into another store: layout kept, media+thumbnail nulled, remap recorded', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();
    $localUuid = app(InstallationIdentity::class)->current();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412, 'Template Sale'), 412);

        return $this->exportBuilderFile();
    });

    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file));

    expect($result['provenance'])->toBe('verified')
        ->and($result['created_count'])->toBe(1)
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412')
        ->and($result['warnings'])->toContain('layout_saved');

    $template = $ctx->runForTenant((int) $b->getKey(), fn (): ?BuilderTemplate => BuilderTemplate::query()->first());
    expect($template)->not->toBeNull()
        ->and($template->thumbnail_media_id)->toBeNull();

    $stored = $ctx->runForTenant((int) $b->getKey(), fn (): ?string => $this->storedTemplateLayoutJson($template));
    expect($stored)->toContain('Template Sale')->not->toContain('412');

    $sourceId = $file['sections'][0]['rows'][0]['source_id'];
    $mapped = $ctx->runForTenant((int) $b->getKey(), fn (): ?int => app(TransferRemapInterface::class)->resolve(TransferRemapInterface::UNIDENTIFIED, 'builder', 'templates', $sourceId));
    expect($mapped)->toBe((int) $template->getKey());
});

it('a genuine own-store template import keeps its thumbnail and layout media', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412), 412);

        return $this->exportBuilderFile();
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importBuilderFile($file));

    expect($result['provenance'])->toBe('verified')
        ->and($result['updated_count'])->toBe(1);

    $template = $ctx->runForTenant((int) $a->getKey(), fn (): ?BuilderTemplate => BuilderTemplate::query()->first());
    expect($template->thumbnail_media_id)->toBe(412);
});

it('matches by name and updates fields + layout on update strategy', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $ctx->runForTenant((int) $b->getKey(), function (): void {
        $this->makeTemplate('Promo', $this->heroHeadingLayoutJson('Old'), null, 'draft');
        // Store B has no medium 412; give its layout a different shape
        // by creating after the fact is unnecessary — the import
        // replaces layout+status wholesale.
    });
    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412, 'New'), 412, 'published');

        return $this->exportBuilderFile();
    });

    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file));

    expect($result['updated_count'])->toBe(1);
    $template = $ctx->runForTenant((int) $b->getKey(), fn (): ?BuilderTemplate => BuilderTemplate::query()->first());
    $stored = $ctx->runForTenant((int) $b->getKey(), fn (): ?string => $this->storedTemplateLayoutJson($template));
    expect($template->status->value)->toBe('published')
        ->and($stored)->toContain('New')->not->toContain('Old');
});

it('skip strategy leaves an existing template completely untouched', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $ctx->runForTenant((int) $b->getKey(), function (): void {
        $this->makeTemplate('Promo', $this->heroHeadingLayoutJson('Keep'), null, 'draft');
    });
    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412, 'Replace'), 412, 'published');

        return $this->exportBuilderFile();
    });

    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file, false, TransferStrategyEnum::SKIP));

    expect($result['skipped_count'])->toBe(1);
    $template = $ctx->runForTenant((int) $b->getKey(), fn (): ?BuilderTemplate => BuilderTemplate::query()->first());
    $stored = $ctx->runForTenant((int) $b->getKey(), fn (): ?string => $this->storedTemplateLayoutJson($template));
    expect($template->status->value)->toBe('draft')
        ->and($stored)->toContain('Keep');
});

it('an explicit null layout deletes the template layout but keeps the template (layout_deleted)', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $ctx->runForTenant((int) $b->getKey(), function (): void {
        $this->makeTemplate('Promo', $this->heroHeadingLayoutJson('Doomed'));
    });
    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', null);

        return $this->exportBuilderFile();
    });
    // makeTemplate(null) creates an empty-blocks document; a template
    // that exported layout=null is one never saved — simulate by
    // deleting its document rows before export.
    $ctx->runForTenant((int) $a->getKey(), function (): void {
        $template = BuilderTemplate::query()->first();
        DB::transaction(function () use ($template): void {
            app(LayoutGatewayInterface::class)
                ->delete(LayoutTarget::template((int) $template->getKey()));
        });
    });
    $file = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->exportBuilderFile());
    expect($file['sections'][0]['rows'][0]['payload']['layout'])->toBeNull();

    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file));

    expect($result['warnings'])->toContain('layout_deleted');
    $template = $ctx->runForTenant((int) $b->getKey(), fn (): ?BuilderTemplate => BuilderTemplate::query()->first());
    expect($template)->not->toBeNull()
        ->and($ctx->runForTenant((int) $b->getKey(), fn (): ?string => $this->storedTemplateLayoutJson($template)))->toBeNull();
});

it('an absent layout key leaves the template layout untouched (layout_untouched)', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $before = $ctx->runForTenant((int) $b->getKey(), function (): ?string {
        $template = $this->makeTemplate('Promo', $this->heroHeadingLayoutJson('Keep'));

        return $this->storedTemplateLayoutJson($template);
    });
    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412, 'Ignored'));

        return $this->exportBuilderFile();
    });
    unset($file['sections'][0]['rows'][0]['payload']['layout']);
    $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file));

    expect($result['warnings'])->toContain('layout_untouched');
    $template = $ctx->runForTenant((int) $b->getKey(), fn (): ?BuilderTemplate => BuilderTemplate::query()->first());
    $after = $ctx->runForTenant((int) $b->getKey(), fn (): ?string => $this->storedTemplateLayoutJson($template));
    expect($after)->toBe($before);
});

it('dry runs report outcomes and write nothing', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412));

        return $this->exportBuilderFile();
    });

    $countBefore = $ctx->runForTenant((int) $b->getKey(), fn (): int => BuilderTemplate::query()->count());
    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file, true));

    expect($result['created_count'])->toBe(1)
        ->and($result['warnings'])->toContain('layout_saved')
        ->and($ctx->runForTenant((int) $b->getKey(), fn (): int => BuilderTemplate::query()->count()))->toBe($countBefore);
});

it('a binding failure in a template layout fails the row and creates nothing', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $layout = json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 'grid1', 'type' => 'product-grid', 'schemaVersion' => 1,
            'props' => ['columns' => 4, 'products' => ['provider' => 'catalog.products', 'query' => ['pick' => 'brand', 'category_id' => null, 'brand_id' => 999999, 'limit' => 8]]],
        ]],
    ]);

    $file = $ctx->runForTenant((int) $a->getKey(), function () use ($layout): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412));
        $file = $this->exportBuilderFile();
        $file['sections'][0]['rows'][0]['payload']['layout'] = $layout;
        $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

        return $file;
    });

    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file));

    expect(collect($result['errors'])->contains(fn (string $e): bool => str_contains($e, 'layout_invalid:binding_ref:catalog.products:999999')))->toBeTrue()
        ->and($ctx->runForTenant((int) $b->getKey(), fn (): int => BuilderTemplate::query()->count()))->toBe(0);
});

it('serves the per-module data endpoints with signature provenance', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->makeTemplate('Promo', $this->heroLayoutJson(412));

        return $this->exportBuilderFile();
    });

    $headers = ['X-Tenant-Id' => (string) $b->getKey()];

    $export = $this->withHeaders($headers)->get($this->baseUrl('/admin/data/export'));
    $export->assertOk();
    $exported = json_decode($export->streamedContent(), true);
    expect($exported['signature'])->toMatch('/^[0-9a-f]{64}$/');
    expect($exported['module'])->toBe('builder');

    $preview = $this->withHeaders($headers)->postJson($this->baseUrl('/admin/data/import/preview'), [
        'file' => UploadedFile::fake()->createWithContent('builder.json', (string) json_encode($file)),
    ]);
    $preview->assertOk();
    expect($preview->json('data.provenance'))->toBe('verified');
});

it('round-trips a nested section document unchanged (Phase 4A)', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $nestedJson = (string) json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 's1', 'type' => 'section', 'schemaVersion' => 1,
            'props' => ['padding' => 'lg', 'children' => [
                ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Nested sale']],
            ]],
        ]],
    ]);

    $file = $ctx->runForTenant((int) $a->getKey(), function () use ($nestedJson): array {
        $this->makeTemplate('Nested promo', $nestedJson);

        return $this->exportBuilderFile();
    });

    $result = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importBuilderFile($file));

    expect($result['created_count'])->toBe(1)
        ->and($result['warnings'])->toContain('layout_saved');

    $template = $ctx->runForTenant((int) $b->getKey(), fn (): ?BuilderTemplate => BuilderTemplate::query()->first());
    $stored = $ctx->runForTenant((int) $b->getKey(), fn (): ?string => $this->storedTemplateLayoutJson($template));

    $decoded = json_decode((string) $stored, true);
    expect($decoded['blocks'][0]['type'])->toBe('section')
        ->and($decoded['blocks'][0]['props']['children'][0]['type'])->toBe('hero')
        ->and($decoded['blocks'][0]['props']['children'][0]['props']['heading'])->toBe('Nested sale');
});
