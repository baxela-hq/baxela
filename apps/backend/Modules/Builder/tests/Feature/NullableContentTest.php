<?php

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Content\Models\Page;
use Modules\Content\Schemas\Page\PageTranslationSchema;
use Tests\TestCase;

/**
 * Nullable page content (plan §7.2): fresh schema accepts null, the
 * migration rolls back by replacing nulls with ''.
 */
uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('stores null page content and the migration down() restores NOT NULL', function () {
    TestCase::defaultLanguage();
    $page = Page::factory()->create();

    $page->translations()->create([
        'language_id' => TestCase::defaultLanguage()->getKey(),
        'title' => 'No content',
        'slug' => 'no-content',
        'content' => null,
        'description' => null,
    ]);

    $migration = require module_path('Content', 'database/migrations/2026_12_05_000002_make_page_translation_content_nullable.php');

    $migration->down();

    try {
        $value = DB::table(PageTranslationSchema::TABLE)->value(PageTranslationSchema::CONTENT);
        expect($value)->toBe('');

        // A nested transaction (savepoint) keeps the outer test
        // transaction usable on PostgreSQL after the failed insert.
        expect(function () use ($page): void {
            DB::transaction(function () use ($page): void {
                $page->translations()->create([
                    'language_id' => TestCase::defaultLanguage()->getKey(),
                    'title' => 'Still null',
                    'slug' => 'still-null',
                    'content' => null,
                    'description' => null,
                ]);
            });
        })->toThrow(QueryException::class);
    } finally {
        $migration->up();
    }
});
