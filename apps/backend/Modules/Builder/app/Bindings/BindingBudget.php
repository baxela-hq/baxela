<?php

namespace Modules\Builder\Bindings;

/** One provider call's statement budget (plan §3.4). */
final class BindingBudget
{
    public bool $installing = false;

    public function __construct(public readonly float $deadlineMs) {}
}
