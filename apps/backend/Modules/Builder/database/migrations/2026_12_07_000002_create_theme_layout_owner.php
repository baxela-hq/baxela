<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    /**
     * Theme composition: the theme_layout layout owner. One row per
     * (store, theme, region) — the row id becomes the layout owner id,
     * language-scoped like a page type (the same partial unique index
     * builder_docs_page_layout_unique already covers every non-template
     * owner). Existing PostgreSQL databases also need their enum/
     * owner-lang constraints rebuilt to admit the new owner kind; fresh
     * databases get the extended clauses from the original builder-tables
     * migration. SQLite tests recreate the triggers the same way.
     */
    public function up(): void
    {
        Schema::create(BuilderThemeLayoutSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->string(BuilderThemeLayoutSchema::THEME, 64);
            $table->string(BuilderThemeLayoutSchema::REGION, 64);
            $table->timestamp(BuilderThemeLayoutSchema::INITIALIZED_AT)->nullable();
            $table->timestamps();

            $table->unique(
                [TenantColumn::TENANT_ID, BuilderThemeLayoutSchema::THEME, BuilderThemeLayoutSchema::REGION],
                'builder_theme_layouts_tenant_theme_region_unique'
            );
        });

        $driver = Schema::getConnection()->getDriverName();

        if ($driver === 'pgsql') {
            $table = BuilderDocumentSchema::TABLE;
            $type = BuilderDocumentSchema::OWNER_TYPE;
            $language = BuilderDocumentSchema::LANGUAGE_ID;

            DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_documents_owner_type_check");
            DB::statement(
                "ALTER TABLE {$table} ADD CONSTRAINT builder_documents_owner_type_check"
                ." CHECK ({$type} IN ('page', 'template', 'page_type', 'theme_layout'))"
            );

            DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_docs_owner_lang_check");
            DB::statement(
                "ALTER TABLE {$table} ADD CONSTRAINT builder_docs_owner_lang_check"
                ." CHECK (({$type} = 'page' AND {$language} IS NOT NULL)"
                ." OR ({$type} = 'page_type' AND {$language} IS NOT NULL)"
                ." OR ({$type} = 'theme_layout' AND {$language} IS NOT NULL)"
                ." OR ({$type} = 'template' AND {$language} IS NULL))"
            );

            return;
        }

        if ($driver === 'sqlite') {
            $this->recreateSqliteTriggers();
        }
    }

    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if ($driver === 'pgsql') {
            $table = BuilderDocumentSchema::TABLE;
            $type = BuilderDocumentSchema::OWNER_TYPE;
            $language = BuilderDocumentSchema::LANGUAGE_ID;

            // Any theme_layout layouts die with the owner kind itself.
            DB::statement("DELETE FROM {$table} WHERE {$type} = 'theme_layout'");

            DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_docs_owner_lang_check");
            DB::statement(
                "ALTER TABLE {$table} ADD CONSTRAINT builder_docs_owner_lang_check"
                ." CHECK (({$type} = 'page' AND {$language} IS NOT NULL)"
                ." OR ({$type} = 'page_type' AND {$language} IS NOT NULL)"
                ." OR ({$type} = 'template' AND {$language} IS NULL))"
            );

            DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_documents_owner_type_check");
            DB::statement(
                "ALTER TABLE {$table} ADD CONSTRAINT builder_documents_owner_type_check"
                ." CHECK ({$type} IN ('page', 'template', 'page_type'))"
            );
        } elseif ($driver === 'sqlite') {
            // The original clause set, restored before the row delete so
            // the constraint applies only to later writes.
            $this->recreateSqliteTriggers(withThemeLayout: false);
            DB::statement('DELETE FROM '.BuilderDocumentSchema::TABLE.' WHERE '.BuilderDocumentSchema::OWNER_TYPE.' = \'theme_layout\'');
        }

        Schema::dropIfExists(BuilderThemeLayoutSchema::TABLE);
    }

    private function recreateSqliteTriggers(bool $withThemeLayout = true): void
    {
        $table = BuilderDocumentSchema::TABLE;
        $type = BuilderDocumentSchema::OWNER_TYPE;
        $language = BuilderDocumentSchema::LANGUAGE_ID;

        DB::statement("DROP TRIGGER IF EXISTS builder_docs_owner_lang_insert");
        DB::statement("DROP TRIGGER IF EXISTS builder_docs_owner_lang_update");

        $themeClause = $withThemeLayout
            ? " OR ('theme_layout' = NEW.{$type} AND NEW.{$language} IS NOT NULL)"
            : '';
        $when = "(NOT (('page' = NEW.{$type} AND NEW.{$language} IS NOT NULL)"
            ." OR ('page_type' = NEW.{$type} AND NEW.{$language} IS NOT NULL)"
            .$themeClause
            ." OR ('template' = NEW.{$type} AND NEW.{$language} IS NULL)))";

        DB::statement(
            "CREATE TRIGGER builder_docs_owner_lang_insert BEFORE INSERT ON {$table}"
            ." FOR EACH ROW WHEN {$when} BEGIN SELECT RAISE(ABORT, 'builder document owner/language mismatch'); END"
        );
        DB::statement(
            "CREATE TRIGGER builder_docs_owner_lang_update BEFORE UPDATE ON {$table}"
            ." FOR EACH ROW WHEN {$when} BEGIN SELECT RAISE(ABORT, 'builder document owner/language mismatch'); END"
        );
    }
};
