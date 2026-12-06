<?php

namespace Modules\Content\Tests\Support;

use Illuminate\Http\Request;
use RuntimeException;

/** A request whose associative helpers explode (plan §12 J20). */
class ThrowingRequest extends Request
{
    public function json($key = null, $default = null): mixed
    {
        throw new RuntimeException('Request::json() must not be used on layout endpoints');
    }

    public function input($key = null, $default = null): mixed
    {
        throw new RuntimeException('Request::input() must not be used on layout endpoints');
    }

    public function all($key = null): array
    {
        throw new RuntimeException('Request::all() must not be used on layout endpoints');
    }
}
