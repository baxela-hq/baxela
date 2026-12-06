<?php

namespace Modules\Builder\Http\Controllers\Admin\Context;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Support\Tenancy\TenantContext;

class ShowContextController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $currency = app(CoreGatewayInterface::class)->getDefaultCurrency();
        $tenant = app(TenantContext::class)->tenant();

        return response()->json([
            'data' => [
                'store' => [
                    'name' => $tenant->name,
                    'currency' => $currency === null ? null : [
                        'code' => $currency->code,
                        'symbol' => $currency->symbol,
                        'is_symbol_right' => $currency->is_symbol_right,
                        'decimal_places' => (int) $currency->decimal_places,
                    ],
                ],
            ],
        ]);
    }
}
