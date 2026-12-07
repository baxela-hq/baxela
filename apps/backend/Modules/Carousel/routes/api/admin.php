<?php

use Illuminate\Support\Facades\Route;
use Modules\Carousel\Http\Controllers\Admin\Carousel\CreateCarouselController;
use Modules\Carousel\Http\Controllers\Admin\Carousel\DeleteCarouselController;
use Modules\Carousel\Http\Controllers\Admin\Carousel\ListCarouselController;
use Modules\Carousel\Http\Controllers\Admin\Carousel\ShowCarouselController;
use Modules\Carousel\Http\Controllers\Admin\Carousel\UpdateCarouselController;
use Modules\Carousel\Http\Controllers\Admin\CarouselSlide\CreateCarouselSlideController;
use Modules\Carousel\Http\Controllers\Admin\CarouselSlide\DeleteCarouselSlideController;
use Modules\Carousel\Http\Controllers\Admin\CarouselSlide\ListCarouselSlideController;
use Modules\Carousel\Http\Controllers\Admin\CarouselSlide\ReorderCarouselSlidesController;
use Modules\Carousel\Http\Controllers\Admin\CarouselSlide\ShowCarouselSlideController;
use Modules\Carousel\Http\Controllers\Admin\CarouselSlide\UpdateCarouselSlideController;
use Modules\Core\Http\Middleware\PermissionMiddleware;

Route::middleware(['auth:sanctum', PermissionMiddleware::class])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/carousels', ListCarouselController::class)->name('carousels.list');
    Route::post('/carousels', CreateCarouselController::class)->name('carousels.create');
    Route::get('/carousels/{id}', ShowCarouselController::class)->name('carousels.show');
    Route::patch('/carousels/{id}', UpdateCarouselController::class)->name('carousels.update');
    Route::delete('/carousels/{id}', DeleteCarouselController::class)->name('carousels.delete');

    // Registered before the {slideId} routes so the literal segment is
    // never captured as an id.
    Route::patch('/carousels/{id}/slides/reorder', ReorderCarouselSlidesController::class)->name('slides.reorder');

    Route::get('/carousels/{id}/slides', ListCarouselSlideController::class)->name('slides.list');
    Route::post('/carousels/{id}/slides', CreateCarouselSlideController::class)->name('slides.create');
    Route::get('/carousels/{id}/slides/{slideId}', ShowCarouselSlideController::class)->name('slides.show');
    Route::patch('/carousels/{id}/slides/{slideId}', UpdateCarouselSlideController::class)->name('slides.update');
    Route::delete('/carousels/{id}/slides/{slideId}', DeleteCarouselSlideController::class)->name('slides.delete');
});
