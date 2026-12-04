<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Modules\Content\Schemas\PostComment\PostCommentSchema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table(PostCommentSchema::TABLE, function (Blueprint $table): void {
            $table->unsignedBigInteger(PostCommentSchema::LANGUAGE_ID)->nullable();
            $table->index(PostCommentSchema::LANGUAGE_ID, 'content_post_comments_language_idx');
        });
    }

    public function down(): void
    {
        Schema::table(PostCommentSchema::TABLE, function (Blueprint $table): void {
            $table->dropIndex('content_post_comments_language_idx');
            $table->dropColumn(PostCommentSchema::LANGUAGE_ID);
        });
    }
};
