<?php

namespace Modules\Tenant\Http\Controllers\Admin\TenantDomain;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Tenant\Actions\Admin\TenantDomain\IssueDomainChallengeAction;

class IssueTenantDomainChallengeController extends Controller
{
    public function __construct(protected IssueDomainChallengeAction $action) {}

    public function __invoke(string $id, string $domainId): JsonResponse
    {
        return response()->json(['data' => $this->action->handle($id, $domainId)]);
    }
}
