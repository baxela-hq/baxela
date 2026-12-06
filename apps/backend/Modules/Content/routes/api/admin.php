<?php

use Illuminate\Support\Facades\Route;
use Modules\Content\Http\Controllers\Admin\Data\ExportContentDataController;
use Modules\Content\Http\Controllers\Admin\Data\ImportContentDataController;
use Modules\Content\Http\Controllers\Admin\Data\ListContentDataImportsController;
use Modules\Content\Http\Controllers\Admin\Data\PreviewContentDataImportController;
use Modules\Content\Http\Controllers\Admin\Featured\ListFeaturedController;
use Modules\Content\Http\Controllers\Admin\Featured\UpdateFeaturedController;
use Modules\Content\Http\Controllers\Admin\Page\ApplyPageTemplateController;
use Modules\Content\Http\Controllers\Admin\Page\CreatePageController;
use Modules\Content\Http\Controllers\Admin\Page\DeletePageController;
use Modules\Content\Http\Controllers\Admin\Page\ListPageController;
use Modules\Content\Http\Controllers\Admin\Page\SavePageLayoutController;
use Modules\Content\Http\Controllers\Admin\Page\SetHomePageController;
use Modules\Content\Http\Controllers\Admin\Page\ShowPageController;
use Modules\Content\Http\Controllers\Admin\Page\ShowPageLayoutController;
use Modules\Content\Http\Controllers\Admin\Page\UpdatePageController;
use Modules\Content\Http\Controllers\Admin\Page\UpdatePageStatusController;
use Modules\Content\Http\Controllers\Admin\Post\CreatePostController;
use Modules\Content\Http\Controllers\Admin\Post\DeletePostController;
use Modules\Content\Http\Controllers\Admin\Post\ListPostController;
use Modules\Content\Http\Controllers\Admin\Post\ShowPostController;
use Modules\Content\Http\Controllers\Admin\Post\UpdatePostController;
use Modules\Content\Http\Controllers\Admin\PostCategory\CreatePostCategoryController;
use Modules\Content\Http\Controllers\Admin\PostCategory\DeletePostCategoryController;
use Modules\Content\Http\Controllers\Admin\PostCategory\ListPostCategoryController;
use Modules\Content\Http\Controllers\Admin\PostCategory\ShowPostCategoryController;
use Modules\Content\Http\Controllers\Admin\PostCategory\UpdatePostCategoryController;
use Modules\Content\Http\Controllers\Admin\PostComment\CreatePostCommentController;
use Modules\Content\Http\Controllers\Admin\PostComment\DeletePostCommentController;
use Modules\Content\Http\Controllers\Admin\PostComment\ListPostCommentController;
use Modules\Content\Http\Controllers\Admin\PostComment\ShowPostCommentController;
use Modules\Content\Http\Controllers\Admin\PostComment\UpdatePostCommentController;
use Modules\Core\Http\Middleware\PermissionMiddleware;

Route::middleware(['auth:sanctum', PermissionMiddleware::class])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/pages', ListPageController::class)->name('pages.list');
    Route::post('/pages', CreatePageController::class)->name('pages.create');
    Route::get('/pages/{id}', ShowPageController::class)->name('pages.show');
    Route::patch('/pages/{id}', UpdatePageController::class)->name('pages.update');
    Route::delete('/pages/{id}', DeletePageController::class)->name('pages.delete');
    Route::patch('/pages/{id}/status', UpdatePageStatusController::class)->name('pages.status');
    Route::patch('/pages/{id}/home', SetHomePageController::class)->name('pages.home');
    Route::get('/pages/{id}/layouts/{language}', ShowPageLayoutController::class)->name('pages.layout.show');
    Route::put('/pages/{id}/layouts/{language}', SavePageLayoutController::class)->name('pages.layout.update');
    Route::post('/pages/{id}/layouts/{language}/apply-template', ApplyPageTemplateController::class)->name('pages.layout.apply-template');

    Route::get('/posts', ListPostController::class)->name('posts.list');
    Route::post('/posts', CreatePostController::class)->name('posts.create');
    Route::get('/posts/{id}', ShowPostController::class)->name('posts.show');
    Route::patch('/posts/{id}', UpdatePostController::class)->name('posts.update');
    Route::delete('/posts/{id}', DeletePostController::class)->name('posts.delete');

    Route::get('/featured', ListFeaturedController::class)->name('featured.list');
    Route::put('/featured', UpdateFeaturedController::class)->name('featured.update');

    Route::get('/post-categories', ListPostCategoryController::class)->name('post-categories.list');
    Route::post('/post-categories', CreatePostCategoryController::class)->name('post-categories.create');
    Route::get('/post-categories/{id}', ShowPostCategoryController::class)->name('post-categories.show');
    Route::patch('/post-categories/{id}', UpdatePostCategoryController::class)->name('post-categories.update');
    Route::delete('/post-categories/{id}', DeletePostCategoryController::class)->name('post-categories.delete');

    Route::get('/post-comments', ListPostCommentController::class)->name('post-comments.list');
    Route::post('/post-comments', CreatePostCommentController::class)->name('post-comments.create');
    Route::get('/post-comments/{id}', ShowPostCommentController::class)->name('post-comments.show');
    Route::patch('/post-comments/{id}', UpdatePostCommentController::class)->name('post-comments.update');
    Route::delete('/post-comments/{id}', DeletePostCommentController::class)->name('post-comments.delete');
    // The module's own data-transfer endpoints (per-module surface from
    // the transfer standard's phase plan; the central transfer endpoints
    // remain available).
    Route::get('/data/export', ExportContentDataController::class)->name('data.export');
    Route::post('/data/import/preview', PreviewContentDataImportController::class)->name('data.import.preview');
    Route::post('/data/import', ImportContentDataController::class)->name('data.import');
    Route::get('/data/imports', ListContentDataImportsController::class)->name('data.imports.list');
});
