<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Modules\Content\Schemas\Page\PageSchema;
use Modules\Content\Schemas\Page\PageSeoTranslationSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create(PageSeoTranslationSchema::TABLE, function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->index(TenantColumn::TENANT_ID);
            $table->foreignId(PageSeoTranslationSchema::PAGE_ID)
                ->constrained(PageSchema::TABLE)->onDelete('cascade');
            $table->unsignedBigInteger(PageSeoTranslationSchema::LANGUAGE_ID)->nullable();
            $table->string(PageSeoTranslationSchema::META_TITLE)->nullable();
            $table->string(PageSeoTranslationSchema::META_DESCRIPTION)->nullable();
            $table->string(PageSeoTranslationSchema::OPEN_GRAPH_TITLE)->nullable();
            $table->string(PageSeoTranslationSchema::OPEN_GRAPH_DESCRIPTION)->nullable();
            $table->timestamps();

            $table->unique([PageSeoTranslationSchema::PAGE_ID, PageSeoTranslationSchema::LANGUAGE_ID]);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists(PageSeoTranslationSchema::TABLE);
    }
};
