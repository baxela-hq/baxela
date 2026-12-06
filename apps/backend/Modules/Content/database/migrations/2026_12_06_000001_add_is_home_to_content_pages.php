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
        Schema::table(PageSchema::TABLE, function (Blueprint $table): void {
            $table->dropColumn(PageSchema::IS_HOME);
        });
    }
};
