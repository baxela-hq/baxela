<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Modules\Builder\Models\BuilderBlock;
use Modules\Builder\Models\BuilderDocument;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Content\Models\Page;
use Modules\Content\Transfer\ContentTransfer;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportOptions;
use Modules\Core\Support\Transfer\InstallationIdentity;
use Modules\Core\Support\Transfer\ModuleTransferRunner;
use Modules\Core\Support\Transfer\TransferFormat;
use Tests\TestCase;

/**
 * G1 (plan §11): the mechanical gate that Steps A1-A3 implemented
 * nothing of §7.4. Removed in the first commit of Step A4.
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('G1 holds through A1-A3: no §7.4 transfer surface exists', function () {
    TestCase::defaultLanguage();

    $page = Page::factory()->create();
    $page->translations()->create([
        'language_id' => TestCase::defaultLanguage()->getKey(),
        'title' => 'Landing',
        'slug' => 'landing',
        'content' => null,
        'description' => null,
    ]);

    $gateway = app(LayoutGatewayInterface::class);
    $target = LayoutTarget::pageLanguage((int) $page->getKey(), (int) TestCase::defaultLanguage()->getKey());
    $document = LayoutDocument::fromJson('{"version":1,"blocks":[{"id":"h1","type":"hero","schemaVersion":1,"props":{"heading":"Hi"}}]}');
    DB::transaction(fn () => $gateway->save($target, $document, 0));

    $transfer = app(ContentTransfer::class);

    // 1. Export carries no layout key even for a page with a layout.
    $rows = $transfer->exportRows(ContentTransfer::SECTION_PAGES);
    expect($rows)->not->toBeEmpty();
    foreach ($rows as $row) {
        foreach ($row['payload']['translations'] as $translation) {
            expect($translation)->not->toHaveKey('layout');
        }
    }

    // 2. Importing a file whose rows carry layout writes no builder rows.
    $importRows = [[
        'source_id' => 999001,
        'payload' => [
            'status' => 'draft',
            'translations' => [[
                'language' => 'en',
                'title' => 'Imported',
                'slug' => 'imported-with-layout',
                'content' => null,
                'description' => null,
                'layout' => '{"version":1,"blocks":[]}',
            ]],
        ],
    ]];
    $beforeDocuments = BuilderDocument::query()->count();
    $beforeBlocks = BuilderBlock::query()->count();
    $result = $transfer->importRows(ContentTransfer::SECTION_PAGES, $importRows, new ImportOptions);
    expect(BuilderDocument::query()->count())->toBe($beforeDocuments)
        ->and(BuilderBlock::query()->count())->toBe($beforeBlocks);

    // 3-6. No signature machinery.
    expect(class_exists('Modules\\Core\\Support\\Transfer\\StoreScopedIdImport'))->toBeFalse()
        ->and(class_exists('Modules\\Core\\Support\\Transfer\\TransferEnvelopeSignature'))->toBeFalse()
        ->and((new ReflectionClass(TransferFormat::class))->hasConstant('KEY_SIGNATURE'))->toBeFalse()
        ->and((new ReflectionClass(InstallationIdentity::class))->hasMethod('find'))->toBeFalse()
        ->and((new ReflectionClass(ImportOptions::class))->hasProperty('provenanceVerified'))->toBeFalse();

    // 7. No Builder transfer class and no transfer config key.
    expect(config('builder.transfer'))->toBeNull();
    $builderApp = module_path('Builder', 'app');
    $implementsTransfer = false;
    $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($builderApp));
    foreach ($iterator as $file) {
        if ($file->isFile() && str_ends_with($file->getFilename(), '.php')
            && str_contains((string) file_get_contents($file->getPathname()), 'ModuleTransferInterface')) {
            $implementsTransfer = true;
        }
    }
    expect($implementsTransfer)->toBeFalse();

    // 8. No builder.admin.data.* route.
    foreach (Route::getRoutes()->getRoutes() as $route) {
        expect((string) $route->getName())->not->toStartWith('builder.admin.data.');
    }

    // 9. No Transfer directory in the Builder module.
    expect(is_dir(module_path('Builder', 'app/Transfer')))->toBeFalse();

    // 10. The standard envelope has no signature key.
    $envelope = app(ModuleTransferRunner::class)->envelope($transfer, 'content');
    expect($envelope)->not->toHaveKey('signature');
});
