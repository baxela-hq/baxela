<?php

namespace Modules\Builder\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Test-only (BUILDER_TEST_FAULTS): carries the php-fpm worker pid so
 * the H series can prove one worker handled a sequence (plan §12).
 */
class AddBuilderTestWorkerHeader
{
    public function handle(Request $request, Closure $next): Response
    {
        /** @var Response $response */
        $response = $next($request);
        $response->headers->set('X-Test-Worker', (string) getmypid());

        return $response;
    }
}
