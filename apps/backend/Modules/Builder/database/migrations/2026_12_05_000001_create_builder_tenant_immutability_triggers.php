<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Builder\Schemas\BuilderBlock\BuilderBlockSchema;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    /** @var list<string> */
    private array $tables = [
        BuilderDocumentSchema::TABLE,
        BuilderBlockSchema::TABLE,
        BuilderTemplateSchema::TABLE,
    ];

    public function up(): void
    {
        $driver = Schema::getConnection()->getDriverName();
        $column = TenantColumn::TENANT_ID;

        if ($driver === 'pgsql') {
            DB::statement("CREATE OR REPLACE FUNCTION baxela_forbid_tenant_id_change() RETURNS trigger AS \$\$ BEGIN IF NEW.{$column} IS DISTINCT FROM OLD.{$column} THEN RAISE EXCEPTION 'tenant_id is immutable'; END IF; RETURN NEW; END; \$\$ LANGUAGE plpgsql;");
        }

        foreach ($this->tables as $table) {
            if (! Schema::hasTable($table)) {
                continue;
            }
            $trigger = $table.'_tenant_immutable';
            if ($driver === 'pgsql') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger} ON \"{$table}\"");
                DB::statement("CREATE TRIGGER {$trigger} BEFORE UPDATE ON \"{$table}\" FOR EACH ROW WHEN (OLD.{$column} IS DISTINCT FROM NEW.{$column}) EXECUTE FUNCTION baxela_forbid_tenant_id_change()");
            } elseif ($driver === 'sqlite') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger}");
                DB::statement("CREATE TRIGGER {$trigger} BEFORE UPDATE ON \"{$table}\" FOR EACH ROW WHEN OLD.{$column} IS NOT NEW.{$column} BEGIN SELECT RAISE(ABORT, 'tenant_id is immutable'); END;");
            }
        }
    }

    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        foreach ($this->tables as $table) {
            $trigger = $table.'_tenant_immutable';
            if ($driver === 'pgsql') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger} ON \"{$table}\"");
            } elseif ($driver === 'sqlite') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger}");
            }
        }
    }
};
