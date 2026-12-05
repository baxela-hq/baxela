<?php

namespace Modules\Builder\Bindings;

use RuntimeException;

/** The provider budget ran out before a statement was sent (plan §3.4). */
class BindingProviderTimeout extends RuntimeException {}
