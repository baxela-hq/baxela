<?php

use Illuminate\Support\Facades\Route;
use Modules\Carousel\Http\Controllers\Public\Carousel\ListCarouselController;
use Modules\Carousel\Http\Controllers\Public\Carousel\ShowCarouselController;

Route::prefix('public')->name('public.')->group(function () {
    Route::get('/carousels', ListCarouselController::class)->name('carousels.list');
    Route::get('/carousels/{slug}', ShowCarouselController::class)->name('carousels.show');
});
