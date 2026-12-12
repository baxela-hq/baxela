<?php

use Illuminate\Support\Facades\Route;
use Modules\Builder\Http\Controllers\Public\EditMode\RedeemEditTicketController;
use Modules\Builder\Http\Controllers\Public\EditMode\VerifyEditSessionController;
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

    // Storefront live editing (Phase 3A): the storefront's redeem
    // route exchanges a single-use ticket for an edit session, and
    // verifies the session cookie per edit-mode page load. Both are
    // tenant-bound by construction (the ticket/session payload must
    // match the host-resolved store) and fail closed.
    Route::post('/edit-mode/redeem', RedeemEditTicketController::class)
        ->name('edit-mode.redeem')
        ->middleware('throttle:10,1');
    Route::post('/edit-mode/verify', VerifyEditSessionController::class)
        ->name('edit-mode.verify')
        ->middleware('throttle:120,1');
});
