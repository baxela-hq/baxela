<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderBlock;
use Modules\Builder\Models\BuilderDocument;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Content\Models\Page;
use Modules\Content\Transfer\ContentTransfer;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Transfer\TransferRemapInterface;
use Modules\Core\Contracts\Gateways\Transfer\TransferStrategyEnum;
use Modules\Core\Support\Transfer\InstallationIdentity;
use Modules\Core\Support\Transfer\ModuleTransferRunner;
use Modules\Core\Support\Transfer\TransferEnvelopeSignature;
use Modules\Core\Support\Transfer\TransferFormat;
use Modules\Media\Models\Media;
use Tests\TestCase;

/**
 * T1-T19 + K6/K9 (plan §12): layouts in the store transfer (§7.4).
 * Two stores of one installation; Store A's medium 412 must never be
 * attached by a file that does not prove Store A + this installation.
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function (): void {
    TestCase::defaultLanguage();
    $this->actingAs($this->superAdminUser());
});

it('T1 genuine other-store export verifies but admits no raw number: image nulled, store A medium untouched', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('verified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');

    $page = $ctx->runForTenant((int) $a->getKey(), fn (): ?Page => $this->storedPageBySlug('landing'));
    expect($page)->not->toBeNull();

    $stored = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($page, (int) TestCase::defaultLanguage()->getKey()));
    expect($stored)->not->toContain('412');
    // Store A's own medium 412 still exists, unreferenced by the import.
    expect($ctx->runForTenant((int) $a->getKey(), fn (): bool => Media::query()->find(412) !== null))->toBeTrue();
});

it('T2 the same file with source_tenant rewritten to Store A is unverified and nulled', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $file[TransferFormat::KEY_SOURCE_TENANT] = 'store-a';

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('provenance_unverified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');
});

it('T3 another installation\'s file with source_installation rewritten locally is unverified', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();
    $identity = app(InstallationIdentity::class);

    $file = $ctx->runForTenant((int) $b->getKey(), function () use ($identity): array {
        $identity->rotate(); // become the foreign installation
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $identity->rotate(); // back on this installation (a fresh uuid)
    $file[TransferFormat::KEY_SOURCE_INSTALLATION] = $identity->find();

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');
});

it('T4 T1\'s file without a signature is unverified and nulled', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    unset($file[TransferFormat::KEY_SIGNATURE]);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');
});

it('T5 T1\'s file with a random signature is unverified and nulled', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $file[TransferFormat::KEY_SIGNATURE] = str_repeat('d', 64);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');
});

it('T6 a genuine Store A export with one media id edited (signature kept) is unverified; the edited id does not resolve', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $edited = str_replace('"media_id":412', '"media_id":413', $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout']);
    $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = $edited;

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:413');
});

it('T7 a reformatted genuine Store A export verifies and references 412 again, alt kept (K6)', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Sale', 'Keep me'));

        return $this->exportContentFile();
    });

    $recursiveSort = function (mixed $value) use (&$recursiveSort): mixed {
        if (is_array($value) && ! array_is_list($value)) {
            ksort($value);

            return array_map($recursiveSort, $value);
        }
        if (is_array($value)) {
            return array_map($recursiveSort, $value);
        }

        return $value;
    };
    $reformatted = (string) json_encode($recursiveSort($file), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => app(ModuleTransferRunner::class)->run(
        't7.json',
        $reformatted,
        TransferStrategyEnum::UPDATE,
        false,
        'content',
        app(ContentTransfer::class),
    ));

    expect($result['provenance'])->toBe('verified');

    $page = $ctx->runForTenant((int) $a->getKey(), fn (): ?Page => $this->storedPageBySlug('landing'));
    $stored = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($page, (int) TestCase::defaultLanguage()->getKey()));
    expect($stored)->toContain('"media_id":412')
        ->and($stored)->toContain('Keep me');
    $refs = app(LayoutMediaReferences::class)->extract(LayoutDocument::fromJson((string) $stored));
    expect($refs)->toBe([412]);
});

it('T8 a Store A export signed before identity rotation admits no raw number', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    app(InstallationIdentity::class)->rotate();

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');
});

it('T9 allow_raw_ids=true does not reach the raw tier for a layout', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $file[TransferFormat::KEY_SOURCE_TENANT] = 'store-a';

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file, false, null, true));

    expect($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');
});

it('T10 Store B\'s recorded mapping is not used by Store A, and B is unchanged', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();
    $localUuid = app(InstallationIdentity::class)->current();

    $file = $ctx->runForTenant((int) $b->getKey(), function () use ($localUuid): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));
        // B's ledger maps the shared source id to B's own medium 900.
        app(TransferRemapInterface::class)->record($localUuid, 'media', 'media', 412, 900);

        return $this->exportContentFile();
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));
    expect($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');

    $bMapping = $ctx->runForTenant((int) $b->getKey(), fn (): ?int => app(TransferRemapInterface::class)->resolve($localUuid, 'media', 'media', 412));
    expect($bMapping)->toBe(900);
});

it('a recorded mapping in the importing store resolves even for an unverified file', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();
    $localUuid = app(InstallationIdentity::class)->current();

    $ctx->runForTenant((int) $a->getKey(), function () use ($localUuid): void {
        $this->mediaWithForcedId(900);
        app(TransferRemapInterface::class)->record($localUuid, 'media', 'media', 412, 900);
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));
    });
    $file = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->exportContentFile());
    unset($file[TransferFormat::KEY_SIGNATURE]);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('unverified');
    $page = $ctx->runForTenant((int) $a->getKey(), fn (): ?Page => $this->storedPageBySlug('landing-1') ?? $this->storedPageBySlug('landing'));
    $stored = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($page, (int) TestCase::defaultLanguage()->getKey()));
    expect($stored)->toContain('"media_id":900');
});

it('a genuine own-store import with the medium deleted nulls with unknown_media', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $ctx->runForTenant((int) $a->getKey(), function (): void {
        DB::table('media_media')->where('id', 412)->delete();
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('verified')
        ->and($result['warnings'])->toContain('unknown_media:412');
});

it('T11 layouts with {}, [], nested empties and a Persian string round-trip type-identically', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $layoutJson = json_encode([
        'version' => 1,
        'blocks' => [
            ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'سلام دنیا', 'image' => ['media_id' => 412, 'alt' => ''], 'align' => 'start']],
            ['id' => 'brandrow1', 'type' => 'brand-row', 'schemaVersion' => 1, 'props' => new stdClass],
            ['id' => 'faq1', 'type' => 'faq', 'schemaVersion' => 1, 'props' => ['heading' => 'پرسش‌ها', 'items' => []]],
        ],
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

    $exportedText = $ctx->runForTenant((int) $a->getKey(), function () use ($layoutJson): string {
        $this->pageWithLayoutJson('landing', $layoutJson);
        $file = $this->exportContentFile();

        return $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'];
    });

    $result = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $file = $this->exportContentFile();

        return $this->importContentFile($file);
    });
    expect($result['provenance'])->toBe('verified');

    $stored = $ctx->runForTenant((int) $a->getKey(), function (): ?string {
        $page = Page::query()->whereKeyNot(0)->orderByDesc('id')->first();

        return $this->storedLayoutJson($page, (int) TestCase::defaultLanguage()->getKey());
    });
    // Canonical text identical: {} stayed {}, [] stayed [], Persian intact.
    expect($stored)->toBe(LayoutDocument::fromJson($layoutJson)->toJson())
        ->and($stored)->toContain('سلام دنیا')
        ->and($exportedText)->toBe(LayoutDocument::fromJson($layoutJson)->toJson());
});

it('T12 a non-JSON layout text fails the row with layout_invalid:layout_json and writes nothing', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $destinationText = $ctx->runForTenant((int) $a->getKey(), function (): ?string {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Original'));

        return $this->storedLayoutJson(
            $this->storedPageBySlug('landing'),
            (int) TestCase::defaultLanguage()->getKey(),
        );
    });

    $file = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->exportContentFile());
    $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = '{not json';
    $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect(collect($result['errors'])->contains(fn (string $e): bool => str_contains($e, 'layout_invalid:layout_json')))->toBeTrue()
        ->and($ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($this->storedPageBySlug('landing'), (int) TestCase::defaultLanguage()->getKey())))->toBe($destinationText);
});

it('T13 a layout carried as a nested object fails with layout_invalid:layout_json', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = json_decode($this->heroLayoutJson(412), true);
    $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect(collect($result['errors'])->contains(fn (string $e): bool => str_contains($e, 'layout_invalid:layout_json')))->toBeTrue();
});

it('T14 a string layout replaces the destination layout (layout_saved)', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $ctx->runForTenant((int) $a->getKey(), function (): void {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Before'));
    });
    // Export BEFORE overwriting in A: use B's page as the source of truth.
    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'After'));

        return $this->exportContentFile();
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['warnings'])->toContain('layout_saved');
    $stored = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($this->storedPageBySlug('landing'), (int) TestCase::defaultLanguage()->getKey()));
    expect($stored)->toContain('After')->not->toContain('Before');
});

it('T15 an explicit null layout deletes the destination layout (layout_deleted)', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $ctx->runForTenant((int) $a->getKey(), function (): void {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Doomed'));
    });
    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing'); // never saved a layout

        return $this->exportContentFile();
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['warnings'])->toContain('layout_deleted');
    $page = $ctx->runForTenant((int) $a->getKey(), fn (): ?Page => $this->storedPageBySlug('landing'));
    $stored = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($page, (int) TestCase::defaultLanguage()->getKey()));
    expect($stored)->toBeNull();
    $documents = $ctx->runForTenant((int) $a->getKey(), fn (): int => BuilderDocument::query()
        ->where('owner_type', 'page')->where('owner_id', $page->getKey())->count());
    expect($documents)->toBe(0);
});

it('T16 an absent layout key leaves the destination layout untouched and type-identical', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $before = $ctx->runForTenant((int) $a->getKey(), function (): ?string {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Keep me'));

        return $this->storedLayoutJson($this->storedPageBySlug('landing'), (int) TestCase::defaultLanguage()->getKey());
    });
    $file = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Ignored'));

        return $this->exportContentFile();
    });
    unset($file['sections'][0]['rows'][0]['payload']['translations'][0]['layout']);
    $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['warnings'])->toContain('layout_untouched');
    $after = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($this->storedPageBySlug('landing'), (int) TestCase::defaultLanguage()->getKey()));
    expect($after)->toBe($before);
});

it('T17 skip strategy touches no layout in any of the three cases', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $original = $ctx->runForTenant((int) $a->getKey(), function (): ?string {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Original'));

        return $this->storedLayoutJson($this->storedPageBySlug('landing'), (int) TestCase::defaultLanguage()->getKey());
    });

    // One file per case, each re-signed, each imported with skip.
    $variants = [];
    $variants['save'] = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Replacement'));

        return $this->exportContentFile();
    });
    $variants['delete'] = $variants['save'];
    $variants['delete']['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = null;
    $variants['delete'][TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($variants['delete']);
    $variants['absent'] = $variants['save'];
    unset($variants['absent']['sections'][0]['rows'][0]['payload']['translations'][0]['layout']);
    $variants['absent'][TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($variants['absent']);

    foreach (['save', 'delete', 'absent'] as $case) {
        $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($variants[$case], false, TransferStrategyEnum::SKIP));
        expect($result['skipped_count'])->toBe(1);
        $after = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($this->storedPageBySlug('landing'), (int) TestCase::defaultLanguage()->getKey()));
        expect($after)->toBe($original, "case {$case}");
    }
});

it('T18 dry runs report saved/deleted/untouched and write nothing', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $ctx->runForTenant((int) $a->getKey(), function (): void {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Original'));
    });
    $base = $ctx->runForTenant((int) $b->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'Replacement'));

        return $this->exportContentFile();
    });

    $documentsBefore = $ctx->runForTenant((int) $a->getKey(), fn (): int => BuilderDocument::query()->count());
    $blocksBefore = $ctx->runForTenant((int) $a->getKey(), fn (): int => BuilderBlock::query()->count());

    $outcomes = [];
    foreach (['save' => $base, 'delete' => null, 'absent' => null] as $case => $file) {
        if ($case === 'delete') {
            $file = $base;
            $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = null;
            $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);
        }
        if ($case === 'absent') {
            $file = $base;
            unset($file['sections'][0]['rows'][0]['payload']['translations'][0]['layout']);
            $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);
        }
        $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file, true));
        $outcomes[$case] = $result['warnings'];
    }

    expect($outcomes['save'])->toContain('layout_saved')
        ->and($outcomes['delete'])->toContain('layout_deleted')
        ->and($outcomes['absent'])->toContain('layout_untouched')
        ->and($ctx->runForTenant((int) $a->getKey(), fn (): int => BuilderDocument::query()->count()))->toBe($documentsBefore)
        ->and($ctx->runForTenant((int) $a->getKey(), fn (): int => BuilderBlock::query()->count()))->toBe($blocksBefore);
});

it('T19 exporting a never-saved language as null deletes it at the destination; re-export carries null', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $ctx->runForTenant((int) $b->getKey(), function (): void {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412, 'B layout'));
    });
    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing');

        return $this->exportContentFile();
    });
    expect($file['sections'][0]['rows'][0]['payload']['translations'][0])->toHaveKey('layout')
        ->and($file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'])->toBeNull();

    $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->importContentFile($file));

    $reexport = $ctx->runForTenant((int) $b->getKey(), fn (): array => $this->exportContentFile());
    expect($reexport['sections'][0]['rows'][0]['payload']['translations'][0]['layout'])->toBeNull();
});

it('K6 a genuine own-store export verifies and the layout references 412', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect($result['provenance'])->toBe('verified');
    $page = $ctx->runForTenant((int) $a->getKey(), fn () => Page::query()->orderByDesc('id')->first());
    $stored = $ctx->runForTenant((int) $a->getKey(), fn (): ?string => $this->storedLayoutJson($page, (int) TestCase::defaultLanguage()->getKey()));
    expect($stored)->toContain('"media_id":412');
});

it('K9 an Ed25519 forgery with allow_raw_ids=true still admits no raw number for the layout', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_ED25519]);
    $raw = '';
    openssl_sign((string) json_encode($file), $raw, $key, 0);
    $file['public_key'] = base64_encode(openssl_pkey_get_details($key)['key']);
    $file[TransferFormat::KEY_SIGNATURE] = bin2hex($raw);

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file, false, null, true));

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('ref_unresolvable_legacy:media.media:412');
});

it('an unresolved binding category fails the row and writes nothing', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $layout = json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 'grid1', 'type' => 'product-grid', 'schemaVersion' => 1,
            'props' => ['columns' => 4, 'products' => ['provider' => 'catalog.products', 'query' => ['pick' => 'category', 'category_id' => 999999, 'brand_id' => null, 'limit' => 8]]],
        ]],
    ]);

    // The gateway validator would refuse this layout at save time,
    // so the file is crafted from a genuine envelope (signed locally).
    $file = $ctx->runForTenant((int) $a->getKey(), function () use ($layout): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));
        $file = $this->exportContentFile();
        $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = $layout;
        $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

        return $file;
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect(collect($result['errors'])->contains(fn (string $e): bool => str_contains($e, 'layout_invalid:binding_ref:catalog.products:999999')))->toBeTrue()
        ->and($ctx->runForTenant((int) $a->getKey(), fn (): int => BuilderDocument::query()->count()))->toBe(1); // only the export-source page's own layout
});

it('an unknown post-category slug fails the row with layout_invalid:binding_ref:content.posts', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $layout = json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 'posts1', 'type' => 'featured-posts', 'schemaVersion' => 1,
            'props' => ['columns' => 3, 'posts' => ['provider' => 'content.posts', 'query' => ['featured' => false, 'category_slug' => 'no-such-category', 'limit' => 4]]],
        ]],
    ]);

    $file = $ctx->runForTenant((int) $a->getKey(), function () use ($layout): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));
        $file = $this->exportContentFile();
        $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = $layout;
        $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

        return $file;
    });

    $result = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($file));

    expect(collect($result['errors'])->contains(fn (string $e): bool => str_contains($e, 'layout_invalid:binding_ref:content.posts:no-such-category')))->toBeTrue();
});

it('an unknown block type and an unknown schema version fail their rows with layout_invalid codes', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $unknownType = json_encode(['version' => 1, 'blocks' => [[
        'id' => 'x1', 'type' => 'mystery-block', 'schemaVersion' => 1, 'props' => [],
    ]]]);
    $unknownSchema = json_encode(['version' => 1, 'blocks' => [[
        'id' => 'h1', 'type' => 'hero', 'schemaVersion' => 99, 'props' => ['heading' => 'Hi'],
    ]]]);

    // The gateway validator would refuse these layouts at save time,
    // so the files are crafted from a genuine envelope (signed
    // locally) with the layout text swapped.
    $genuine = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('landing', $this->heroLayoutJson(412));

        return $this->exportContentFile();
    });
    $makeFile = function (string $layout) use ($genuine): array {
        $file = $genuine;
        $file['sections'][0]['rows'][0]['payload']['translations'][0]['layout'] = $layout;
        $file[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($file);

        return $file;
    };

    $typeResult = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($makeFile($unknownType)));
    expect(collect($typeResult['errors'])->contains(fn (string $e): bool => str_contains($e, 'layout_invalid:unknown_block_type:mystery-block')))->toBeTrue();

    $schemaResult = $ctx->runForTenant((int) $a->getKey(), fn (): array => $this->importContentFile($makeFile($unknownSchema)));
    expect(collect($schemaResult['errors'])->contains(fn (string $e): bool => str_contains($e, 'layout_invalid:unsupported_schema:hero@99')))->toBeTrue();
});

it('export writes the layout key (string or null) for every translation row', function () {
    [$a, $b, $ctx] = $this->transferLayoutTwoStores();

    $file = $ctx->runForTenant((int) $a->getKey(), function (): array {
        $this->pageWithLayoutJson('with-layout', $this->heroLayoutJson(412));
        $this->pageWithLayoutJson('without-layout');

        return $this->exportContentFile();
    });

    $bySlug = [];
    foreach ($file['sections'][0]['rows'] as $row) {
        $bySlug[$row['payload']['translations'][0]['slug']] = $row['payload']['translations'][0];
    }
    expect($bySlug['with-layout'])->toHaveKey('layout')
        ->and($bySlug['with-layout']['layout'])->toBeString()
        ->and($bySlug['without-layout']['layout'])->toBeNull();
});
