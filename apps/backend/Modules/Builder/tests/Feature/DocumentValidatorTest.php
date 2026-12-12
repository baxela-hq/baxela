<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Builder\Layout\BindingQueryValidator;
use Modules\Builder\Layout\DocumentValidator;
use Modules\Builder\Layout\RichTextValidator;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('accepts and rejects the document parity fixtures V1-V29', function (mixed $case) {
    $validator = $this->documentWithProbe();
    $document = LayoutDocument::fromJson(json_encode($case->document, LayoutDocument::ENCODE_FLAGS));

    if ($case->verdict === 'valid') {
        expect($validator->errors($document))->toBeEmpty();
    } else {
        expect($validator->errors($document))->toContain($case->error);
    }
})->with(function () {
    $cases = json_decode((string) file_get_contents(__DIR__.'/../../../../../../contracts/fixtures/documents/cases.json'), false, 512, JSON_THROW_ON_ERROR);

    foreach ($cases as $case) {
        yield $case->id => [$case];
    }
});

it('gives the binding query fixtures the same verdicts', function (mixed $case, string $provider) {
    $validator = app(BindingQueryValidator::class);
    $query = isset($case->raw)
        ? json_decode($case->raw, false, 512, JSON_THROW_ON_ERROR)
        : $case->query;

    $codes = $validator->validateQuery($query, $provider);

    if ($case->verdict === 'valid') {
        expect($codes)->toBeEmpty();
    } else {
        expect($codes)->toContain($case->error);
    }
})->with(function () {
    $map = [
        'catalog.products.json' => 'catalog.products',
        'catalog.categories.json' => 'catalog.categories',
        'catalog.brands.json' => 'catalog.brands',
        'content.posts.json' => 'content.posts',
        'navigation.menu.json' => 'navigation.menu',
        'carousel.slides.json' => 'carousel.slides',
    ];
    foreach ($map as $file => $provider) {
        $cases = json_decode((string) file_get_contents(__DIR__.'/../../../../../../contracts/fixtures/bindings/'.$file), false, 512, JSON_THROW_ON_ERROR);
        foreach ($cases as $case) {
            yield $case->id => [$case, $provider];
        }
    }
});

it('gives the rich-text corpus R1-R24 the same backend verdicts', function (mixed $case) {
    $validator = app(RichTextValidator::class);
    $codes = $validator->validate($case->html);

    if ($case->backend === 'accept') {
        expect($codes)->toBeEmpty();
    } else {
        expect($codes)->toContain($case->error);
    }
})->with(function () {
    $cases = json_decode((string) file_get_contents(__DIR__.'/../../../../../../contracts/fixtures/richtext/cases.json'), false, 512, JSON_THROW_ON_ERROR);
    foreach ($cases as $case) {
        yield $case->id => [$case];
    }
});

it('validates provider outputs O1-O11 against the golden item', function (mixed $item, string $expected) {
    $validator = app(BindingQueryValidator::class);

    if ($expected === 'valid') {
        expect($validator->validateOutput($item, 'catalog.products'))->toBeEmpty();
    } else {
        expect($validator->validateOutput($item, 'catalog.products'))->toContain($expected);
    }
})->with(function () {
    $golden = fn () => json_decode((string) file_get_contents(__DIR__.'/../../../../../../contracts/fixtures/responses/catalog.products.json'), false, 512, JSON_THROW_ON_ERROR);

    $cases = [];
    $cases['golden'] = [$golden(), 'valid'];
    $item = $golden();
    unset($item->price);
    $cases['O1'] = [$item, 'output.missing_key:price'];
    $item = $golden();
    $item->price = null;
    $cases['O2'] = [$item, 'valid'];
    $item = $golden();
    $item->id = null;
    $cases['O3'] = [$item, 'output.null_not_allowed:id'];
    $item = $golden();
    $item->price = 49;
    $cases['O4'] = [$item, 'output.type:price'];
    $item = $golden();
    $item->image_variants = [];
    $cases['O5'] = [$item, 'output.type:image_variants'];
    $item = $golden();
    $item->price = '49.000';
    $cases['O6'] = [$item, 'output.type:price'];
    $item = $golden();
    $item->foo = 'x';
    $cases['O7'] = [$item, 'valid'];
    $item = $golden();
    $item->rating_count = -1;
    $cases['O8'] = [$item, 'output.rule:rating_count'];
    $item = $golden();
    $item->promotion = json_decode('{"id":33}', false);
    $cases['O9'] = [$item, 'output.missing_key:type'];
    $item = $golden();
    $item->created_at = '2026-13-45';
    $cases['O10'] = [$item, 'output.type:created_at'];

    return $cases;
});

it('validates the theme-composition golden responses against their contracts', function (string $file, string $provider) {
    $validator = app(BindingQueryValidator::class);
    $item = json_decode((string) file_get_contents(__DIR__.'/../../../../../../contracts/fixtures/responses/'.$file), false, 512, JSON_THROW_ON_ERROR);

    expect($validator->validateOutput($item, $provider))->toBeEmpty();
})->with([
    'navigation.menu' => ['navigation.menu.json', 'navigation.menu'],
    'carousel.slides' => ['carousel.slides.json', 'carousel.slides'],
]);

it('validates a posts categories entry reduced to its id (O11)', function () {
    $validator = app(BindingQueryValidator::class);
    $item = $this->contractFixture('fixtures/responses/content.posts.json');
    $item->categories = [json_decode('{"id":4}', false)];

    expect($validator->validateOutput($item, 'content.posts'))->toContain('output.missing_key:parent_id');
});

it('keeps the PHP projections equal to the canonical JSON (plan §12)', function () {
    $blocks = require module_path('Builder', 'block-manifests.php');
    expect($blocks)->toHaveKeys(['hero', 'product-grid', 'newsletter', 'rich-text', 'category-showcase', 'brand-row', 'featured-posts', 'promo-banner', 'faq']);
    foreach ($blocks as $type => $manifest) {
        $json = json_decode((string) file_get_contents($this->contractPath('blocks/'.$type.'.json')), true, 512, JSON_THROW_ON_ERROR);
        expect($manifest)->toBe($json);
    }

    // Live-edit bindings ride the same parity: every selector is a
    // string naming a declared prop, and a hero entry survives intact.
    foreach ($blocks as $type => $manifest) {
        foreach ($manifest['liveEdit'] ?? [] as $prop => $selector) {
            expect($selector)->toBeString()
                ->and($manifest['schemas'][0]['fields'])->toHaveKey($prop);
        }
    }
    expect($blocks['hero']['liveEdit'])->toBe(['heading' => 'h1', 'subheading' => 'p', 'ctaLabel' => 'a'])
        ->and($blocks['footer']['liveEdit'])->toBe(['tagline' => 'p.max-w-xs'])
        ->and($blocks['hero-carousel'])->not->toHaveKey('liveEdit');

    $bindings = require module_path('Builder', 'binding-manifests.php');
    foreach ($bindings as $provider => $manifest) {
        $json = json_decode((string) file_get_contents($this->contractPath('bindings/'.$provider.'.json')), true, 512, JSON_THROW_ON_ERROR);
        expect($manifest)->toBe($json);
    }

    $richText = require module_path('Builder', 'rich-text.php');
    $json = json_decode((string) file_get_contents($this->contractPath('rich-text.json')), true, 512, JSON_THROW_ON_ERROR);
    expect($richText)->toBe($json);
});

it('accepts a section with leaf children (Phase 4A)', function () {
    $validator = app(DocumentValidator::class);
    $document = LayoutDocument::fromJson((string) json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 's1', 'type' => 'section', 'schemaVersion' => 1,
            'props' => ['padding' => 'lg', 'children' => [
                ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Inside']],
                ['id' => 'r1', 'type' => 'rich-text', 'schemaVersion' => 1, 'props' => ['body' => '<p>Text</p>']],
            ]],
        ]],
    ]));

    expect($validator->errors($document))->toBeEmpty();
});

it('rejects section-in-section, chrome and page-labels below the root', function () {
    $validator = app(DocumentValidator::class);
    $wrap = fn (array $child): LayoutDocument => LayoutDocument::fromJson((string) json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 's1', 'type' => 'section', 'schemaVersion' => 1,
            'props' => ['children' => [$child]],
        ]],
    ]));

    expect($validator->errors($wrap(['id' => 's2', 'type' => 'section', 'schemaVersion' => 1, 'props' => ['children' => []]])))
        ->toContain('layout.nested_section')
        ->and($validator->errors($wrap(['id' => 'a1', 'type' => 'announcement-bar', 'schemaVersion' => 1, 'props' => ['text' => 'Hi']])))
        ->toContain('layout.chrome_nested')
        ->and($validator->errors($wrap(['id' => 'l1', 'type' => 'page-labels', 'schemaVersion' => 1, 'props' => ['heading' => 'X']])))
        ->toContain('layout.page_labels');
});

it('rejects duplicate ids across nesting levels and unknown child types', function () {
    $validator = app(DocumentValidator::class);
    $document = LayoutDocument::fromJson((string) json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 's1', 'type' => 'section', 'schemaVersion' => 1,
            'props' => ['children' => [
                ['id' => 's1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Dup']],
                ['id' => 'u1', 'type' => 'nope-block', 'schemaVersion' => 1, 'props' => []],
            ]],
        ]],
    ]));

    expect($validator->errors($document))
        ->toContain('layout.duplicate_block_id:s1')
        ->and($validator->errors($document))->toContain('layout.unknown_block_type:nope-block');
});

it('keeps labels documents root-level: a section there is not a labels block', function () {
    $validator = app(DocumentValidator::class);
    $document = LayoutDocument::fromJson((string) json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 's1', 'type' => 'section', 'schemaVersion' => 1,
            'props' => ['children' => [
                ['id' => 'l1', 'type' => 'page-labels', 'schemaVersion' => 1, 'props' => ['heading' => 'X']],
            ]],
        ]],
    ]));

    expect($validator->errors($document, 'products.list:labels'))
        ->toContain('layout.page_labels');
});

it('extracts media references from nested children', function () {
    $document = LayoutDocument::fromJson((string) json_encode([
        'version' => 1,
        'blocks' => [[
            'id' => 's1', 'type' => 'section', 'schemaVersion' => 1,
            'props' => ['children' => [
                ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'H', 'image' => ['media_id' => 42, 'alt' => 'A']]],
            ]],
        ]],
    ]));

    expect(app(LayoutMediaReferences::class)->extract($document))
        ->toBe([42]);
});

it('accepts whitelisted breakpoint overrides and hidden anywhere (Phase 4B)', function () {
    $validator = app(DocumentValidator::class);
    $document = LayoutDocument::fromJson((string) json_encode([
        'version' => 1,
        'blocks' => [
            ['id' => 's1', 'type' => 'section', 'schemaVersion' => 1, 'props' => [
                'padding' => 'md',
                '_breakpoints' => ['mobile' => ['padding' => 'sm', 'hidden' => false]],
            ]],
            ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => [
                'heading' => 'H',
                '_breakpoints' => ['tablet' => ['hidden' => true]],
            ]],
        ],
    ]));

    expect($validator->errors($document))->toBeEmpty();
});

it('rejects unknown breakpoints, non-whitelisted props and bad hidden types', function () {
    $validator = app(DocumentValidator::class);
    $doc = fn (array $props): LayoutDocument => LayoutDocument::fromJson((string) json_encode([
        'version' => 1,
        'blocks' => [['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => $props]],
    ]));

    expect($validator->errors($doc(['heading' => 'H', '_breakpoints' => ['desktop' => ['hidden' => true]]])))
        ->toContain('props.unknown_field:_breakpoints.desktop')
        ->and($validator->errors($doc(['heading' => 'H', '_breakpoints' => ['mobile' => ['padding' => 'sm']]])))
        ->toContain('props.breakpoint_prop:_breakpoints.mobile.padding')
        ->and($validator->errors($doc(['heading' => 'H', '_breakpoints' => ['mobile' => ['hidden' => 'yes']]])))
        ->toContain('props.type:_breakpoints.mobile.hidden')
        ->and($validator->errors($doc(['heading' => 'H', '_breakpoints' => 'nope'])))
        ->toContain('props.type:_breakpoints');
});
