<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Modules\Content\Schemas\Page\PageSchema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table(PageSchema::TABLE, function (Blueprint $table) {
            $table->unsignedBigInteger(PageSchema::IMAGE_MEDIA_ID)->nullable();
            $table->string(PageSchema::IMAGE_URL, 500)->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table(PageSchema::TABLE, function (Blueprint $table) {
            $table->dropColumn([
                PageSchema::IMAGE_MEDIA_ID,
                PageSchema::IMAGE_URL,
            ]);
        });
    }
};
