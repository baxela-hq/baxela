<?php

use Illuminate\Support\Facades\Route;
use Modules\Builder\Http\Controllers\Admin\Bindings\ResolveBindingsController;
use Modules\Builder\Http\Controllers\Admin\Blocks\ListBlocksController;
use Modules\Builder\Http\Controllers\Admin\Context\ShowContextController;
use Modules\Builder\Http\Controllers\Admin\Template\CreateTemplateController;
use Modules\Builder\Http\Controllers\Admin\Template\CreateTemplateFromPageController;
use Modules\Builder\Http\Controllers\Admin\Template\DeleteTemplateController;
use Modules\Builder\Http\Controllers\Admin\Template\ListTemplatesController;
use Modules\Builder\Http\Controllers\Admin\Template\ShowTemplateController;
use Modules\Builder\Http\Controllers\Admin\Template\UpdateTemplateController;
use Modules\Core\Http\Middleware\PermissionMiddleware;

Route::middleware(['auth:sanctum', PermissionMiddleware::class])->prefix('admin')->name('admin.')->group(function (): void {
    Route::get('/blocks', ListBlocksController::class)->name('blocks.list');
    Route::get('/context', ShowContextController::class)->name('context.show');
    Route::post('/bindings/resolve', ResolveBindingsController::class)
        ->name('bindings.resolve')
        ->middleware('throttle:60,1');

    Route::post('/templates/from-page', CreateTemplateFromPageController::class)->name('templates.from-page');
    Route::get('/templates', ListTemplatesController::class)->name('templates.list');
    Route::post('/templates', CreateTemplateController::class)->name('templates.create');
    Route::get('/templates/{id}', ShowTemplateController::class)->name('templates.show');
    Route::patch('/templates/{id}', UpdateTemplateController::class)->name('templates.update');
    Route::delete('/templates/{id}', DeleteTemplateController::class)->name('templates.delete');
});
