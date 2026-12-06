<?php

namespace Modules\Builder\Http\Controllers\Admin\Blocks;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ListBlocksController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        /** @var array<string, array<string, mixed>> $manifests */
        $manifests = require module_path('Builder', 'block-manifests.php');

        return response()->json(['data' => array_values($manifests)]);
    }
}
