<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTargetEnum;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema;
use Modules\Core\Schemas\Shared\TenantColumn;

return new class extends Migration
{
    /**
     * All four tables in one migration, created in dependency order
     * (carousels → translations → slides → slide translations). The
     * single 000000 timestamp is deliberate: it sorts before Core's
     * tenant-immutability trigger migration at 000001, which throws on
     * any inventoried table that does not exist yet (the same approach
     * as the media coordination tables). A dated follow-up migration
     * recreates the triggers on databases migrated before this module
     * existed.
     */
    public function up(): void
    {
        Schema::create(CarouselSchema::TABLE, function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->index(TenantColumn::TENANT_ID);
            // Composite parent key for the layer-3 tenant-safe slide FK.
            $table->unique([TenantColumn::TENANT_ID, CarouselSchema::ID], 'carousel_carousels_tenant_id_unique');
            $table->string(CarouselSchema::SLUG);
            $table->unique([TenantColumn::TENANT_ID, CarouselSchema::SLUG], 'carousel_carousels_tenant_slug_unique');
            $table->boolean(CarouselSchema::IS_ACTIVE)->default(true);
            $table->timestamps();
        });

        Schema::create(CarouselTranslationSchema::TABLE, function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->index(TenantColumn::TENANT_ID);
            $table->unsignedBigInteger(CarouselTranslationSchema::CAROUSEL_ID);
            // Composite tenant-safe FK (unlike menu_menu_translations, whose
            // single-column FK predates the layer-3 rule).
            $table->foreign([TenantColumn::TENANT_ID, CarouselTranslationSchema::CAROUSEL_ID], 'carousel_translations_tenant_carousel_fk')
                ->references([TenantColumn::TENANT_ID, CarouselSchema::ID])
                ->on(CarouselSchema::TABLE)
                ->cascadeOnDelete();
            $table->unsignedBigInteger(CarouselTranslationSchema::LANGUAGE_ID);
            $table->string(CarouselTranslationSchema::TITLE);
            $table->string(CarouselTranslationSchema::DESCRIPTION)->nullable();
            $table->timestamps();

            $table->unique(
                [CarouselTranslationSchema::CAROUSEL_ID, CarouselTranslationSchema::LANGUAGE_ID],
                'carousel_translations_carousel_language_unique'
            );
        });

        Schema::create(CarouselSlideSchema::TABLE, function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->index(TenantColumn::TENANT_ID);
            $table->unsignedBigInteger(CarouselSlideSchema::CAROUSEL_ID);
            $table->foreign([TenantColumn::TENANT_ID, CarouselSlideSchema::CAROUSEL_ID], 'carousel_slides_tenant_carousel_fk')
                ->references([TenantColumn::TENANT_ID, CarouselSchema::ID])
                ->on(CarouselSchema::TABLE)
                ->cascadeOnDelete();
            $table->unsignedInteger(CarouselSlideSchema::POSITION)->nullable();
            $table->boolean(CarouselSlideSchema::IS_ACTIVE)->default(true);
            $table->unsignedBigInteger(CarouselSlideSchema::IMAGE_MEDIA_ID);
            $table->string(CarouselSlideSchema::IMAGE_URL, 500);
            $table->string(CarouselSlideSchema::URL, 500)->nullable();
            $table->enum(CarouselSlideSchema::TARGET, CarouselSlideTargetEnum::cases())->nullable();
            $table->timestamps();

            $table->index([CarouselSlideSchema::CAROUSEL_ID, CarouselSlideSchema::POSITION], 'carousel_slides_carousel_position_index');
            // Composite parent key for the layer-3 tenant-safe translation FK.
            $table->unique([TenantColumn::TENANT_ID, CarouselSlideSchema::ID], 'carousel_slides_tenant_id_unique');
        });

        Schema::create(CarouselSlideTranslationSchema::TABLE, function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger(TenantColumn::TENANT_ID);
            $table->index(TenantColumn::TENANT_ID);
            $table->unsignedBigInteger(CarouselSlideTranslationSchema::SLIDE_ID);
            $table->foreign([TenantColumn::TENANT_ID, CarouselSlideTranslationSchema::SLIDE_ID], 'carousel_slide_translations_tenant_slide_fk')
                ->references([TenantColumn::TENANT_ID, CarouselSlideSchema::ID])
                ->on(CarouselSlideSchema::TABLE)
                ->cascadeOnDelete();
            $table->unsignedBigInteger(CarouselSlideTranslationSchema::LANGUAGE_ID);
            $table->string(CarouselSlideTranslationSchema::TITLE);
            $table->string(CarouselSlideTranslationSchema::DESCRIPTION)->nullable();
            $table->string(CarouselSlideTranslationSchema::BUTTON_TEXT)->nullable();
            $table->string(CarouselSlideTranslationSchema::ALT_TEXT)->nullable();
            $table->timestamps();

            $table->unique(
                [CarouselSlideTranslationSchema::SLIDE_ID, CarouselSlideTranslationSchema::LANGUAGE_ID],
                'carousel_slide_translations_slide_language_unique'
            );
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists(CarouselSlideTranslationSchema::TABLE);
        Schema::dropIfExists(CarouselSlideSchema::TABLE);
        Schema::dropIfExists(CarouselTranslationSchema::TABLE);
        Schema::dropIfExists(CarouselSchema::TABLE);
    }
};
