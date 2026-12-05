<?php

namespace Modules\Builder\Bindings;

use Closure;
use Illuminate\Database\Connection;
use Illuminate\Http\Request;
use LogicException;
use WeakReference;

/**
 * The request-lifecycle budget of plan §3.4: the budget lives on the
 * request object, never in a static map or on the connection. Only
 * the set of connections whose before-statement callback is
 * registered is process-wide, and it holds no budget.
 */
final class BindingBudgets
{
    private const string ATTRIBUTE_KEY = 'builder.binding_budget';

    /** @var array<int, WeakReference<Connection>> */
    private static array $registered = [];

    /** @var null|Closure(): float */
    private static ?Closure $clockForTests = null;

    /** Test-only: invoked at the top of every callback run. */
    public static ?Closure $beforeStatementProbeForTests = null;

    /** Test-only: invoked when a connection's callback is registered. */
    public static ?Closure $installProbeForTests = null;

    public static function nowMs(): float
    {
        if (self::$clockForTests !== null) {
            return (self::$clockForTests)();
        }

        return microtime(true) * 1000;
    }

    /** Test-only controlled clock. */
    public static function setClockForTests(?Closure $clock): void
    {
        self::$clockForTests = $clock;
    }

    public static function installOnce(Connection $connection): void
    {
        $id = spl_object_id($connection);
        if (isset(self::$registered[$id]) && self::$registered[$id]->get() === $connection) {
            return;
        }

        $connection->beforeExecuting(function ($query, $bindings, $conn): void {
            self::beforeStatement($conn);
        });
        self::$registered[$id] = WeakReference::create($connection);
        if (self::$installProbeForTests !== null) {
            (self::$installProbeForTests)($connection);
        }
    }

    public static function activate(Connection $connection, BindingBudget $budget): void
    {
        $request = self::boundRequest();
        if ($request === null) {
            throw new LogicException('Binding budgets require a bound HTTP request.');
        }
        if ($request->attributes->has(self::ATTRIBUTE_KEY)) {
            throw new LogicException('A binding budget is already active on this request.');
        }

        $request->attributes->set(self::ATTRIBUTE_KEY, [
            'connection' => $connection,
            'budget' => $budget,
        ]);
    }

    public static function activeFor(Connection $connection): ?BindingBudget
    {
        $request = self::boundRequest();
        if ($request === null || ! $request->attributes->has(self::ATTRIBUTE_KEY)) {
            return null;
        }

        $entry = $request->attributes->get(self::ATTRIBUTE_KEY);
        if (! is_array($entry) || ($entry['connection'] ?? null) !== $connection) {
            return null;
        }

        /** @var BindingBudget $budget */
        $budget = $entry['budget'];

        // Hard lifetime (plan §3.4): ignored once deadline + 10s passed.
        if (self::nowMs() > $budget->deadlineMs + 10000) {
            $request->attributes->remove(self::ATTRIBUTE_KEY);

            return null;
        }

        return $budget;
    }

    public static function deactivate(): void
    {
        self::boundRequest()?->attributes->remove(self::ATTRIBUTE_KEY);
    }

    public static function sweep(): void
    {
        self::boundRequest()?->attributes->remove(self::ATTRIBUTE_KEY);
    }

    private static function boundRequest(): ?Request
    {
        $app = app();
        if (! $app->bound('request')) {
            return null;
        }

        return $app->make('request');
    }

    private static function beforeStatement(Connection $connection): void
    {
        if (self::$beforeStatementProbeForTests !== null) {
            (self::$beforeStatementProbeForTests)($connection);
        }
        $budget = self::activeFor($connection);
        if ($budget === null) {
            return;
        }
        if ($budget->installing) {
            return;
        }
        if ($connection->transactionLevel() === 0) {
            throw new LogicException('A binding budget is valid only inside the provider transaction.');
        }

        $left = $budget->deadlineMs - self::nowMs();
        if ($left <= 0 || $left - 25 < 1) {
            throw new BindingProviderTimeout('Binding budget exhausted.');
        }

        if ($connection->getDriverName() === 'pgsql') {
            $budget->installing = true;
            try {
                $connection->statement('SET LOCAL statement_timeout = 25');
                $left = $budget->deadlineMs - self::nowMs();
                if ($left - 25 < 1) {
                    throw new BindingProviderTimeout('Binding budget exhausted after the guard.');
                }
                $connection->statement('SET LOCAL statement_timeout = '.((int) ceil($left) - 25));
            } finally {
                $budget->installing = false;
            }
        }

        if (self::nowMs() >= $budget->deadlineMs) {
            throw new BindingProviderTimeout('Binding budget exhausted.');
        }
    }
}
