<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Modules\Catalog\Schemas\ProductComment\ProductCommentSchema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table(ProductCommentSchema::TABLE, function (Blueprint $table): void {
            $table->unsignedBigInteger(ProductCommentSchema::LANGUAGE_ID)->nullable();
            $table->index(ProductCommentSchema::LANGUAGE_ID, 'catalog_product_comments_language_idx');
        });
    }

    public function down(): void
    {
        Schema::table(ProductCommentSchema::TABLE, function (Blueprint $table): void {
            $table->dropIndex('catalog_product_comments_language_idx');
            $table->dropColumn(ProductCommentSchema::LANGUAGE_ID);
        });
    }
};
