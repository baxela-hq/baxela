<?php

use Illuminate\Support\Facades\Route;
use Modules\Builder\Http\Controllers\Public\PageType\ShowPublicPageTypeLayoutController;

Route::prefix('public')->name('public.')->group(function () {
    // E3: the storefront's per-store, per-language layout for a page
    // type (product/category). No auth — the tenant resolves from the
    // request host like every public binding source.
    Route::get('/page-types/{type}/layouts/{language}', ShowPublicPageTypeLayoutController::class)
        ->name('page-types.layout.show');
});
