<?php

namespace Modules\Builder\Http\Controllers\Admin\Data;

use Modules\Builder\Schemas\Module;
use Modules\Builder\Transfer\BuilderTransfer;
use Modules\Core\Contracts\Gateways\Transfer\ModuleTransferInterface;
use Modules\Core\Http\Controllers\Transfer\ModuleTransferExportController;

/**
 * Builder module's own data export endpoint — the module-bound
 * subclass of the shared Core file plane (plan §7.4).
 */
class ExportBuilderDataController extends ModuleTransferExportController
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
