<?php

use Illuminate\Support\Facades\Route;
use Modules\Builder\Http\Controllers\Public\PageType\ShowPublicPageTypeLayoutController;
use Modules\Builder\Http\Controllers\Public\ThemeLayout\ShowPublicThemeLayoutController;

Route::prefix('public')->name('public.')->group(function (): void {
    // E3: the storefront's per-store, per-language layout for a page
    // type (product/category). No auth — the tenant resolves from the
    // request host like every public binding source.
    Route::get('/page-types/{type}/layouts/{language}', ShowPublicPageTypeLayoutController::class)
        ->name('page-types.layout.show');

    // Theme composition: the storefront's per-store, per-language
    // layout for a block theme's region (header/footer/home), with the
    // explicit document state for the fallback chain. Same audience
    // rules as the page-type endpoint above.
    Route::get('/themes/{theme}/layouts/{region}/{language}', ShowPublicThemeLayoutController::class)
        ->name('themes.layout.show');
});
