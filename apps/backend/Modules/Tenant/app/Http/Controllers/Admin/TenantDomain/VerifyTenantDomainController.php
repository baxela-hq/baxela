<?php

namespace Modules\Tenant\Http\Controllers\Admin\TenantDomain;

use App\Http\Controllers\Controller;
use Modules\Tenant\Actions\Admin\TenantDomain\VerifyTenantDomainAction;
use Modules\Tenant\Transformers\Admin\TenantDomain\TenantDomainResource;

class VerifyTenantDomainController extends Controller
{
    public function __construct(protected VerifyTenantDomainAction $action) {}

    public function __invoke(string $id, string $domainId): TenantDomainResource
    {
        return TenantDomainResource::make($this->action->handle($id, $domainId));
    }
}
