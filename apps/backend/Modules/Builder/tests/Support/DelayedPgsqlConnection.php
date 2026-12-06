<?php

namespace Modules\Builder\Tests\Support;

use Closure;
use Illuminate\Database\PostgresConnection;
use Illuminate\Database\QueryException;

/**
 * Test double for plan §12 E12–E21: records every statement() and
 * beginTransaction() call with its time, and can delay or replace
 * statements (the SET LOCAL installations of the binding budget).
 * Registered with DB::extend() under the connection's name and
 * installed by DB::purge(), exactly as §12 prescribes.
 */
class DelayedPgsqlConnection extends PostgresConnection
{
    /** @var list<array{kind: string, sql: string|null, at: float}> */
    public array $recordedEvents = [];

    /** Milliseconds to sleep inside beginTransaction(), before it starts. */
    public ?int $beginDelayMs = null;

    /**
     * @var null|Closure(string, int, int, self): (string|null)
     *                                                          (sql, statementIndex, setLocalIndex, connection) => replacement SQL or null
     */
    public ?Closure $statementInterceptor = null;

    private int $statementCount = 0;

    private int $setLocalCount = 0;

    public function beginTransaction()
    {
        $this->recordedEvents[] = ['kind' => 'begin', 'sql' => null, 'at' => microtime(true) * 1000];
        if ($this->beginDelayMs !== null) {
            usleep($this->beginDelayMs * 1000);
        }

        parent::beginTransaction();
    }

    /** @param list<mixed> $bindings */
    public function statement($query, $bindings = [])
    {
        $this->statementCount++;
        $index = $this->statementCount;
        $sql = (string) $query;
        if (str_contains($sql, 'SET LOCAL')) {
            $this->setLocalCount++;
        }
        $setLocalIndex = $this->setLocalCount;

        $replacement = null;
        if ($this->statementInterceptor !== null) {
            $replacement = ($this->statementInterceptor)($sql, $index, $setLocalIndex, $this);
        }

        $executed = $replacement ?? $sql;

        // Recorded after execution so the callback's own SET LOCAL
        // round trips (issued during this statement's beforeExecuting)
        // precede the provider statement they guard, as §12 E4/E18
        // read. A statement the callback itself stopped
        // (BindingProviderTimeout / LogicException) was never sent
        // and is not recorded; one PostgreSQL cancelled (57014) was.
        try {
            $result = parent::statement($executed, $bindings);
            $this->recordedEvents[] = ['kind' => 'statement', 'sql' => $executed, 'at' => microtime(true) * 1000];

            return $result;
        } catch (QueryException $e) {
            $this->recordedEvents[] = ['kind' => 'statement', 'sql' => $executed, 'at' => microtime(true) * 1000];

            throw $e;
        }
    }

    /** Cumulative SET LOCAL calls seen by this connection object. */
    public function setLocalCallCount(): int
    {
        return $this->setLocalCount;
    }

    /** @return list<string> executed SQL strings, in order */
    public function statementSqls(): array
    {
        return array_values(array_map(
            fn (array $event): string => (string) $event['sql'],
            array_filter($this->recordedEvents, fn (array $event): bool => $event['kind'] === 'statement')
        ));
    }

    public function beginCount(): int
    {
        return count(array_filter($this->recordedEvents, fn (array $event): bool => $event['kind'] === 'begin'));
    }
}
