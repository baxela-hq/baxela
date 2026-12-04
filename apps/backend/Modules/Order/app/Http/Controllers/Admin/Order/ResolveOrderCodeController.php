<?php

namespace Modules\Order\Http\Controllers\Admin\Order;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Order\Actions\Admin\Order\ResolveOrderCodeAction;
use Modules\Order\Http\Requests\Admin\Order\ResolveOrderCodeRequest;

/**
 * The staff-side order-code lookup (multi-tenancy §6.9): the caller
 * already knows the code; the action authorizes and returns only the
 * audience's fields. Admin audience + permission middleware — the
 * route's permission row is `order.admin.orders.resolve-code`.
 */
class ResolveOrderCodeController extends Controller
{
    public function __construct(protected ResolveOrderCodeAction $action) {}

    public function __invoke(ResolveOrderCodeRequest $request): JsonResponse
    {
        return response()->json([
            'data' => $this->action->handle((string) $request->validated('order_code')),
        ]);
    }
}
