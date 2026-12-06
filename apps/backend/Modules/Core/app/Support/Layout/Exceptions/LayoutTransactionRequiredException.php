<?php

namespace Modules\Core\Support\Layout\Exceptions;

use LogicException;

/** A locking/mutating layout gateway method ran without a transaction (plan §6.2). */
class LayoutTransactionRequiredException extends LogicException {}
