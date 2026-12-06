<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    /**
     * Core's tenant-immutability trigger migration only covers tables that
     * exist when it runs, and never runs again: databases migrated before
     * the Carousel tables were inventoried have no triggers on them. This
     * migration recreates the same triggers on the four Carousel tables,
     * idempotently, on both engines — reusing the Core function on
     * PostgreSQL. On a fresh database Core's migration already created
     * them; the drop-and-create here is then a harmless no-op.
     */
    public function up(): void
    {
        $driver = Schema::getConnection()->getDriverName();
        $column = TenantColumn::TENANT_ID;

        foreach (self::tables() as $table) {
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

        foreach (self::tables() as $table) {
            $trigger = $table.'_tenant_immutable';
            if ($driver === 'pgsql') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger} ON \"{$table}\"");
            } elseif ($driver === 'sqlite') {
                DB::statement("DROP TRIGGER IF EXISTS {$trigger}");
            }
        }
    }

    /** @return list<string> */
    private static function tables(): array
    {
        return [
            CarouselSchema::TABLE,
            CarouselTranslationSchema::TABLE,
            CarouselSlideSchema::TABLE,
            CarouselSlideTranslationSchema::TABLE,
        ];
    }
};
