<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\Content\Schemas\Page\PageTranslationSchema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table(PageTranslationSchema::TABLE, function (Blueprint $table): void {
            $table->mediumText(PageTranslationSchema::CONTENT)->nullable()->change();
        });
    }

    public function down(): void
    {
        DB::table(PageTranslationSchema::TABLE)
            ->whereNull(PageTranslationSchema::CONTENT)
            ->update([PageTranslationSchema::CONTENT => '']);

        Schema::table(PageTranslationSchema::TABLE, function (Blueprint $table): void {
            $table->mediumText(PageTranslationSchema::CONTENT)->nullable(false)->change();
        });
    }
};
