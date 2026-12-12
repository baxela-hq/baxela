<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Builder\Schemas\BuilderDocumentRevision\BuilderDocumentRevisionSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    /**
     * Revision snapshots (Phase 4E): one row per save, pruned to the
     * latest KEEP per document by the layout gateway in the save
     * transaction. Composite FK mirrors builder_blocks.
     */
    public function up(): void
    {
        Schema::create(BuilderDocumentRevisionSchema::TABLE, function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->unsignedBigInteger(BuilderDocumentRevisionSchema::DOCUMENT_ID);
            $table->unsignedInteger(BuilderDocumentRevisionSchema::REVISION);
            $table->text(BuilderDocumentRevisionSchema::BLOCKS);
            $table->unsignedBigInteger(BuilderDocumentRevisionSchema::AUTHOR_ID)->nullable();
            $table->timestamp(BuilderDocumentRevisionSchema::CREATED_AT);

            $table->foreign([TenantColumn::TENANT_ID, BuilderDocumentRevisionSchema::DOCUMENT_ID])
                ->references([TenantColumn::TENANT_ID, BuilderDocumentSchema::ID])
                ->on(BuilderDocumentSchema::TABLE)
                ->cascadeOnDelete();

            $table->unique(
                [BuilderDocumentRevisionSchema::DOCUMENT_ID, BuilderDocumentRevisionSchema::REVISION],
                'builder_doc_revisions_doc_rev_unique',
            );
            $table->index(
                [TenantColumn::TENANT_ID, BuilderDocumentRevisionSchema::DOCUMENT_ID],
                'builder_doc_revisions_tenant_doc_index',
            );
        });

        $this->syncImmutableTrigger();
    }

    public function down(): void
    {
        Schema::dropIfExists(BuilderDocumentRevisionSchema::TABLE);
    }

    private function syncImmutableTrigger(): void
    {
        $driver = Schema::getConnection()->getDriverName();
        $column = TenantColumn::TENANT_ID;
        $table = BuilderDocumentRevisionSchema::TABLE;
        $trigger = $table.'_tenant_immutable';

        if ($driver === 'pgsql') {
            DB::statement("CREATE OR REPLACE FUNCTION baxela_forbid_tenant_id_change() RETURNS trigger AS \$\$ BEGIN IF NEW.{$column} IS DISTINCT FROM OLD.{$column} THEN RAISE EXCEPTION 'tenant_id is immutable'; END IF; RETURN NEW; END; \$\$ LANGUAGE plpgsql;");
            DB::statement("DROP TRIGGER IF EXISTS {$trigger} ON \"{$table}\"");
            DB::statement("CREATE TRIGGER {$trigger} BEFORE UPDATE ON \"{$table}\" FOR EACH ROW WHEN (OLD.{$column} IS DISTINCT FROM NEW.{$column}) EXECUTE FUNCTION baxela_forbid_tenant_id_change()");
        } elseif ($driver === 'sqlite') {
            DB::statement("DROP TRIGGER IF EXISTS {$trigger}");
            DB::statement("CREATE TRIGGER {$trigger} BEFORE UPDATE ON \"{$table}\" FOR EACH ROW WHEN OLD.{$column} IS NOT NEW.{$column} BEGIN SELECT RAISE(ABORT, 'tenant_id is immutable'); END;");
        }
    }
};
