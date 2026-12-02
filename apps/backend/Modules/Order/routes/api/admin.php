<?php

use Illuminate\Support\Facades\Route;
use Modules\Core\Http\Middleware\PermissionMiddleware;
use Modules\Order\Http\Controllers\Admin\CreditNote\DownloadCreditNotePdfController;
use Modules\Order\Http\Controllers\Admin\CreditNote\ListCreditNoteController;
use Modules\Order\Http\Controllers\Admin\Data\ExportOrderDataController;
use Modules\Order\Http\Controllers\Admin\Data\ImportOrderDataController;
use Modules\Order\Http\Controllers\Admin\Data\ListOrderDataImportsController;
use Modules\Order\Http\Controllers\Admin\Data\PreviewOrderDataImportController;
use Modules\Order\Http\Controllers\Admin\Invoice\DownloadInvoicePdfController;
use Modules\Order\Http\Controllers\Admin\Invoice\IssueInvoiceController;
use Modules\Order\Http\Controllers\Admin\Invoice\ListOrderInvoiceController;
use Modules\Order\Http\Controllers\Admin\Invoice\RetryInvoicePdfController;
use Modules\Order\Http\Controllers\Admin\Invoice\ShowOrderInvoiceController;
use Modules\Order\Http\Controllers\Admin\Invoice\VoidInvoiceController;
use Modules\Order\Http\Controllers\Admin\Order\ListOrderController;
use Modules\Order\Http\Controllers\Admin\Order\ResolveOrderCodeController;
use Modules\Order\Http\Controllers\Admin\Order\ShowOrderController;
use Modules\Order\Http\Controllers\Admin\Order\UpdateOrderController;
use Modules\Order\Http\Controllers\Admin\OrderItem\ListOrderItemController;
use Modules\Order\Http\Controllers\Admin\OrderReturn\ListOrderReturnController;
use Modules\Order\Http\Controllers\Admin\OrderReturn\ShowOrderReturnController;
use Modules\Order\Http\Controllers\Admin\OrderReturn\UpdateOrderReturnController;
use Modules\Order\Http\Controllers\Admin\Stats\ShowStatsController;

Route::middleware(['auth:sanctum', PermissionMiddleware::class])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/stats', ShowStatsController::class)->name('stats.show');
    Route::get('/orders', ListOrderController::class)->name('orders.list');
    // The §6.9 order-code lookup: installation-wide code → the caller's
    // own order (or their store's, for staff). Permission-guarded like
    // every admin route.
    Route::post('/orders/resolve-code', ResolveOrderCodeController::class)->name('orders.resolve-code');
    Route::get('/orders/{id}', ShowOrderController::class)->name('orders.show');
    Route::patch('/orders/{id}', UpdateOrderController::class)->name('orders.update');
    Route::get('/orders/{id}/items', ListOrderItemController::class)->name('orderItems.list');

    Route::get('/returns', ListOrderReturnController::class)->name('returns.list');
    Route::get('/returns/{id}', ShowOrderReturnController::class)->name('returns.show');
    Route::patch('/returns/{id}', UpdateOrderReturnController::class)->name('returns.update');

    // Financial documents (gap-B1): issued invoices and their lifecycle.
    Route::get('/invoices', ListOrderInvoiceController::class)->name('invoices.list');
    Route::get('/invoices/{id}', ShowOrderInvoiceController::class)->name('invoices.show');
    Route::post('/orders/{id}/invoice', IssueInvoiceController::class)->name('orders.invoice.issue');
    Route::patch('/invoices/{id}/void', VoidInvoiceController::class)->name('invoices.void');
    // PDF artifact surface (D7): downloads serve ready documents only;
    // retry is for failed generations — ready-artifact regeneration is
    // ops-only artisan.
    Route::get('/invoices/{id}/pdf', DownloadInvoicePdfController::class)->name('invoices.pdf.download');
    Route::post('/invoices/{id}/pdf/retry', RetryInvoicePdfController::class)->name('invoices.pdf.retry');
    // Credit notes (Phase 4): the refund-backed adjustments, their own
    // sequence and downloads.
    Route::get('/credit-notes', ListCreditNoteController::class)->name('credit-notes.list');
    Route::get('/credit-notes/{id}/pdf', DownloadCreditNotePdfController::class)->name('credit-notes.pdf.download');
    // The module's own data-transfer endpoints (per-module surface from
    // the transfer standard's phase plan; the central transfer endpoints
    // remain available).
    Route::get('/data/export', ExportOrderDataController::class)->name('data.export');
    Route::post('/data/import/preview', PreviewOrderDataImportController::class)->name('data.import.preview');
    Route::post('/data/import', ImportOrderDataController::class)->name('data.import');
    Route::get('/data/imports', ListOrderDataImportsController::class)->name('data.imports.list');
});
