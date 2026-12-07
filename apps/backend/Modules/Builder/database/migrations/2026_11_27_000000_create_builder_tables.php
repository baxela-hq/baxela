<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Builder\Schemas\BuilderBlock\BuilderBlockSchema;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwnerKind;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create(BuilderDocumentSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->enum(BuilderDocumentSchema::OWNER_TYPE, LayoutOwnerKind::cases());
            $table->unsignedBigInteger(BuilderDocumentSchema::OWNER_ID);
            $table->unsignedBigInteger(BuilderDocumentSchema::LANGUAGE_ID)->nullable();
            $table->unsignedInteger(BuilderDocumentSchema::REVISION)->default(1);
            $table->timestamps();

            $table->unique([TenantColumn::TENANT_ID, BuilderDocumentSchema::ID], 'builder_docs_tenant_id_unique');
            $table->index(
                [TenantColumn::TENANT_ID, BuilderDocumentSchema::OWNER_TYPE, BuilderDocumentSchema::OWNER_ID],
                'builder_docs_tenant_owner_index'
            );
        });

        $this->ownerConsistencyConstraint();

        // Partial unique indexes (plan §4.2): one layout per owner.
        DB::statement(
            'CREATE UNIQUE INDEX builder_docs_page_layout_unique ON '.BuilderDocumentSchema::TABLE
            .' ('.TenantColumn::TENANT_ID.', '.BuilderDocumentSchema::OWNER_TYPE.', '.BuilderDocumentSchema::OWNER_ID.', '.BuilderDocumentSchema::LANGUAGE_ID.')'
            .' WHERE '.BuilderDocumentSchema::LANGUAGE_ID.' IS NOT NULL'
        );
        DB::statement(
            'CREATE UNIQUE INDEX builder_docs_template_layout_unique ON '.BuilderDocumentSchema::TABLE
            .' ('.TenantColumn::TENANT_ID.', '.BuilderDocumentSchema::OWNER_ID.')'
            .' WHERE '.BuilderDocumentSchema::OWNER_TYPE." = 'template'"
        );

        Schema::create(BuilderBlockSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->unsignedBigInteger(BuilderBlockSchema::DOCUMENT_ID);
            $table->string(BuilderBlockSchema::BLOCK_ID, 64);
            $table->string(BuilderBlockSchema::BLOCK_TYPE, 100);
            $table->unsignedSmallInteger(BuilderBlockSchema::SCHEMA_VERSION);
            $table->json(BuilderBlockSchema::PROPS);
            $table->unsignedSmallInteger(BuilderBlockSchema::POSITION);
            $table->timestamps();

            $table->foreign([TenantColumn::TENANT_ID, BuilderBlockSchema::DOCUMENT_ID])
                ->references([TenantColumn::TENANT_ID, BuilderDocumentSchema::ID])
                ->on(BuilderDocumentSchema::TABLE)
                ->cascadeOnDelete();
            $table->unique(
                [TenantColumn::TENANT_ID, BuilderBlockSchema::DOCUMENT_ID, BuilderBlockSchema::BLOCK_ID],
                'builder_blocks_tenant_doc_block_unique'
            );
            $table->unique(
                [TenantColumn::TENANT_ID, BuilderBlockSchema::DOCUMENT_ID, BuilderBlockSchema::POSITION],
                'builder_blocks_tenant_doc_pos_unique'
            );
        });

        Schema::create(BuilderTemplateSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->string(BuilderTemplateSchema::NAME, 255);
            $table->enum(BuilderTemplateSchema::STATUS, BuilderTemplateStatusEnum::cases());
            $table->unsignedBigInteger(BuilderTemplateSchema::THUMBNAIL_MEDIA_ID)->nullable();
            $table->timestamps();

            $table->unique([TenantColumn::TENANT_ID, BuilderTemplateSchema::NAME], 'builder_templates_tenant_name_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists(BuilderBlockSchema::TABLE);
        Schema::dropIfExists(BuilderTemplateSchema::TABLE);
        Schema::dropIfExists(BuilderDocumentSchema::TABLE);
    }

    private function ownerConsistencyConstraint(): void
    {
        $table = BuilderDocumentSchema::TABLE;
        $type = BuilderDocumentSchema::OWNER_TYPE;
        $language = BuilderDocumentSchema::LANGUAGE_ID;

        if (Schema::getConnection()->getDriverName() === 'pgsql') {
            DB::statement(
                "ALTER TABLE {$table} ADD CONSTRAINT builder_docs_owner_lang_check"
                ." CHECK ((owner_type = 'page' AND language_id IS NOT NULL)"
                ." OR (owner_type = 'page_type' AND language_id IS NOT NULL)"
                ." OR (owner_type = 'theme_layout' AND language_id IS NOT NULL)"
                ." OR (owner_type = 'template' AND language_id IS NULL))"
            );

            return;
        }

        if (Schema::getConnection()->getDriverName() === 'sqlite') {
            $when = "(NOT (('page' = NEW.{$type} AND NEW.{$language} IS NOT NULL)"
                ." OR ('page_type' = NEW.{$type} AND NEW.{$language} IS NOT NULL)"
                ." OR ('theme_layout' = NEW.{$type} AND NEW.{$language} IS NOT NULL)"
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
    }
};
