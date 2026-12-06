<?php

namespace Modules\Builder\Http\Controllers\Admin\Data;

use Modules\Builder\Schemas\Module;
use Modules\Builder\Transfer\BuilderTransfer;
use Modules\Core\Contracts\Gateways\Transfer\ModuleTransferInterface;
use Modules\Core\Http\Controllers\Transfer\ModuleTransferImportController;

/**
 * Builder module's own import endpoint — replays an uploaded
 * transfer file through BuilderTransfer; dry runs validate without
 * writing.
 */
class ImportBuilderDataController extends ModuleTransferImportController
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
