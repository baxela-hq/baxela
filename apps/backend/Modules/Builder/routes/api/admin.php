<?php

use Illuminate\Support\Facades\Route;
use Modules\Builder\Http\Controllers\Admin\Bindings\ResolveBindingsController;
use Modules\Builder\Http\Controllers\Admin\Blocks\ListBlocksController;
use Modules\Builder\Http\Controllers\Admin\Context\ShowContextController;
use Modules\Builder\Http\Controllers\Admin\Data\ExportBuilderDataController;
use Modules\Builder\Http\Controllers\Admin\Data\ImportBuilderDataController;
use Modules\Builder\Http\Controllers\Admin\Data\ListBuilderDataImportsController;
use Modules\Builder\Http\Controllers\Admin\Data\PreviewBuilderDataImportController;
use Modules\Builder\Http\Controllers\Admin\EditMode\IssueEditTicketController;
use Modules\Builder\Http\Controllers\Admin\PageType\SavePageTypeLayoutController;
use Modules\Builder\Http\Controllers\Admin\PageType\ShowPageTypeLayoutController;
use Modules\Builder\Http\Controllers\Admin\Revision\ListRevisionsController;
use Modules\Builder\Http\Controllers\Admin\Revision\RestoreRevisionController;
use Modules\Builder\Http\Controllers\Admin\Revision\ShowRevisionController;
use Modules\Builder\Http\Controllers\Admin\SitePage\ListSitePagesController;
use Modules\Builder\Http\Controllers\Admin\Template\CreateTemplateController;
use Modules\Builder\Http\Controllers\Admin\Template\CreateTemplateFromPageController;
use Modules\Builder\Http\Controllers\Admin\Template\DeleteTemplateController;
use Modules\Builder\Http\Controllers\Admin\Template\ListTemplatesController;
use Modules\Builder\Http\Controllers\Admin\Template\ShowTemplateController;
use Modules\Builder\Http\Controllers\Admin\Template\UpdateTemplateController;
use Modules\Builder\Http\Controllers\Admin\Theme\ListThemesController;
use Modules\Builder\Http\Controllers\Admin\ThemeLayout\SaveThemeLayoutController;
use Modules\Builder\Http\Controllers\Admin\ThemeLayout\ShowThemeLayoutController;
use Modules\Core\Http\Middleware\PermissionMiddleware;

Route::middleware(['auth:sanctum', PermissionMiddleware::class])->prefix('admin')->name('admin.')->group(function (): void {
    Route::get('/blocks', ListBlocksController::class)->name('blocks.list');
    Route::get('/context', ShowContextController::class)->name('context.show');
    // Storefront live editing (Phase 3A): one-time edit ticket the
    // builder hands to the storefront redeem route.
    Route::post('/edit-mode/ticket', IssueEditTicketController::class)->name('edit-mode.ticket.create');

    Route::post('/bindings/resolve', ResolveBindingsController::class)
        ->name('bindings.resolve')
        ->middleware('throttle:60,1');

    // E3: per-store layouts for the commerce page types — the same
    // GET/PUT contract as a page's layout, keyed by type + language.
    Route::get('/page-types/{type}/layouts/{language}', ShowPageTypeLayoutController::class)->name('page-types.layout.show');
    Route::put('/page-types/{type}/layouts/{language}', SavePageTypeLayoutController::class)->name('page-types.layout.update');

    // Theme composition: per-store layouts for a block theme's regions
    // (header/footer/home) — the page-type GET/PUT contract keyed by
    // theme + region + language. Permission names derive from the route
    // names (builder.admin.themes.*), covered by the owner wildcard like
    // the rest of the builder family.
    // Revision history (Phase 4E): snapshots are written by the layout
    // gateway on every save; restore re-saves through the normal path.
    Route::get('/revisions', ListRevisionsController::class)->name('revisions.list');
    Route::post('/revisions/{id}/restore', RestoreRevisionController::class)->name('revisions.restore');
    Route::get('/revisions/{id}', ShowRevisionController::class)->name('revisions.show');

    // Site pages: the catalog + CMS pages + languages + themes in one
    // payload for the builder's /site sidebar.
    Route::get('/site-pages', ListSitePagesController::class)->name('site-pages.index');

    Route::get('/themes', ListThemesController::class)->name('themes.index');
    Route::get('/themes/{theme}/layouts/{region}/{language}', ShowThemeLayoutController::class)->name('themes.layout.show');
    Route::put('/themes/{theme}/layouts/{region}/{language}', SaveThemeLayoutController::class)->name('themes.layout.update');

    Route::post('/templates/from-page', CreateTemplateFromPageController::class)->name('templates.from-page');
    Route::get('/templates', ListTemplatesController::class)->name('templates.list');
    Route::post('/templates', CreateTemplateController::class)->name('templates.create');
    Route::get('/templates/{id}', ShowTemplateController::class)->name('templates.show');
    Route::patch('/templates/{id}', UpdateTemplateController::class)->name('templates.update');
    Route::delete('/templates/{id}', DeleteTemplateController::class)->name('templates.delete');

    // The module's own data-transfer endpoints (per-module surface
    // from the transfer standard, plan §7.4).
    Route::get('/data/export', ExportBuilderDataController::class)->name('data.export');
    Route::post('/data/import/preview', PreviewBuilderDataImportController::class)->name('data.import.preview');
    Route::post('/data/import', ImportBuilderDataController::class)->name('data.import');
    Route::get('/data/imports', ListBuilderDataImportsController::class)->name('data.imports.list');
});
