<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table(PageSchema::TABLE, function (Blueprint $table): void {
            $table->boolean(PageSchema::IS_HOME)->nullable()->after(PageSchema::STATUS);
        });

        // Exactly one home page per store (E1): the partial index makes
        // the enforcement physical, on both engines.
        DB::statement(
            'CREATE UNIQUE INDEX content_pages_tenant_is_home_unique ON '
            .PageSchema::TABLE.' ('.TenantColumn::TENANT_ID.') WHERE '.PageSchema::IS_HOME
        );
    }

    public function down(): void
    {
        // The partial index is raw SQL (the builder has no partial-index
        // support), so it must be dropped before the column — SQLite
        // walks every index referencing a dropped column and fails while
        // this one still names is_home.
        DB::statement('DROP INDEX IF EXISTS content_pages_tenant_is_home_unique');

        Schema::table(PageSchema::TABLE, function (Blueprint $table): void {
            $table->dropColumn(PageSchema::IS_HOME);
        });
    }
};
