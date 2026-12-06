<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Builder\Schemas\BuilderPageType\BuilderPageTypeSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    /**
     * E3: the page_type layout owner. One row per (store, type) — the
     * row id becomes the layout owner id, language-scoped like a page
     * (the same partial unique index builder_docs_page_layout_unique
     * already covers every non-template owner). Existing PostgreSQL
     * databases also need their enum/owner-lang CHECK constraints
     * rebuilt to admit the new owner kind; fresh databases get the
     * extended clauses from the original builder-tables migration.
     */
    public function up(): void
    {
        Schema::create(BuilderPageTypeSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->string(BuilderPageTypeSchema::TYPE, 64);
            $table->timestamps();

            $table->unique(
                [TenantColumn::TENANT_ID, BuilderPageTypeSchema::TYPE],
                'builder_page_types_tenant_type_unique'
            );
        });

        if (Schema::getConnection()->getDriverName() !== 'pgsql') {
            return;
        }

        $table = BuilderDocumentSchema::TABLE;
        $type = BuilderDocumentSchema::OWNER_TYPE;
        $language = BuilderDocumentSchema::LANGUAGE_ID;

        DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_documents_owner_type_check");
        DB::statement(
            "ALTER TABLE {$table} ADD CONSTRAINT builder_documents_owner_type_check"
            ." CHECK ({$type} IN ('page', 'template', 'page_type'))"
        );

        DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_docs_owner_lang_check");
        DB::statement(
            "ALTER TABLE {$table} ADD CONSTRAINT builder_docs_owner_lang_check"
            ." CHECK (({$type} = 'page' AND {$language} IS NOT NULL)"
            ." OR ({$type} = 'page_type' AND {$language} IS NOT NULL)"
            ." OR ({$type} = 'template' AND {$language} IS NULL))"
        );
    }

    public function down(): void
    {
        Schema::dropIfExists(BuilderPageTypeSchema::TABLE);

        if (Schema::getConnection()->getDriverName() !== 'pgsql') {
            return;
        }

        $table = BuilderDocumentSchema::TABLE;
        $type = BuilderDocumentSchema::OWNER_TYPE;
        $language = BuilderDocumentSchema::LANGUAGE_ID;

        // Any page_type layouts die with the owner kind itself.
        DB::statement("DELETE FROM {$table} WHERE {$type} = 'page_type'");

        DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_docs_owner_lang_check");
        DB::statement(
            "ALTER TABLE {$table} ADD CONSTRAINT builder_docs_owner_lang_check"
            ." CHECK (({$type} = 'page' AND {$language} IS NOT NULL)"
            ." OR ({$type} = 'template' AND {$language} IS NULL))"
        );

        DB::statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS builder_documents_owner_type_check");
        DB::statement(
            "ALTER TABLE {$table} ADD CONSTRAINT builder_documents_owner_type_check"
            ." CHECK ({$type} IN ('page', 'template'))"
        );
    }
};
