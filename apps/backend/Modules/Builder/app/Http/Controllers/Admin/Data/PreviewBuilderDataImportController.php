<?php

namespace Modules\Builder\Http\Controllers\Admin\Data;

use Modules\Builder\Schemas\Module;
use Modules\Builder\Transfer\BuilderTransfer;
use Modules\Core\Contracts\Gateways\Transfer\ModuleTransferInterface;
use Modules\Core\Http\Controllers\Transfer\ModuleTransferPreviewController;

/**
 * Builder module's own import-preview endpoint — structure check of
 * an uploaded file, signature verification reported (plan §7.4).
 */
class PreviewBuilderDataImportController extends ModuleTransferPreviewController
{
    protected function moduleName(): string
    {
        return Module::NAME_LOWER;
    }

    protected function transfer(): ModuleTransferInterface
    {
        return app(BuilderTransfer::class);
    }
}
