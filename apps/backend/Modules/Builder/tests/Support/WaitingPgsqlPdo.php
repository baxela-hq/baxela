<?php

namespace Modules\Builder\Tests\Support;

use Closure;
use Pdo\Pgsql;

/**
 * Test double for plan §12 E17–E19: a Pdo\Pgsql whose commit() and
 * rollBack() can wait and be recorded. Set through setPdo().
 */
class WaitingPgsqlPdo extends Pgsql
{
    /** @var list<array{kind: string, at: float}> */
    public array $events = [];

    /** Milliseconds to sleep inside commit(). */
    public ?int $commitDelayMs = null;

    /** Milliseconds to sleep inside rollBack(). */
    public ?int $rollBackDelayMs = null;

    /** @var null|Closure(string): void invoked with 'commit'|'rollback' */
    public ?Closure $onEvent = null;

    public function commit(): bool
    {
        $this->events[] = ['kind' => 'commit', 'at' => microtime(true) * 1000];
        if ($this->onEvent !== null) {
            ($this->onEvent)('commit');
        }
        if ($this->commitDelayMs !== null) {
            usleep($this->commitDelayMs * 1000);
        }

        return parent::commit();
    }

    public function rollBack(): bool
    {
        $this->events[] = ['kind' => 'rollback', 'at' => microtime(true) * 1000];
        if ($this->onEvent !== null) {
            ($this->onEvent)('rollback');
        }
        if ($this->rollBackDelayMs !== null) {
            usleep($this->rollBackDelayMs * 1000);
        }

        return parent::rollBack();
    }

    public function commitCount(): int
    {
        return count(array_filter($this->events, fn (array $event): bool => $event['kind'] === 'commit'));
    }

    public function rollBackCount(): int
    {
        return count(array_filter($this->events, fn (array $event): bool => $event['kind'] === 'rollback'));
    }
}
