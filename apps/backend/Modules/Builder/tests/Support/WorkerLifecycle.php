<?php

namespace Modules\Builder\Tests\Support;

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Database\Connection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Modules\Auth\Models\User;

/**
 * Worker-lifecycle harness (plan §12 W): one application, one
 * connection object never reconnected between requests, each request
 * a new Illuminate\Http\Request sent through the HTTP kernel.
 */
class WorkerLifecycle
{
    public readonly Connection $connection;

    /** @var array<string, string> */
    public array $baselineSettings;

    /** @var array<int, string> */
    private array $tokens = [];

    public ?Request $lastRequest = null;

    public function __construct()
    {
        $this->connection = DB::connection();
        $this->baselineSettings = $this->settings();
    }

    /** @return array<string, string> */
    public function settings(): array
    {
        $settings = [];
        foreach (['statement_timeout', 'transaction_timeout', 'lock_timeout', 'idle_in_transaction_session_timeout'] as $name) {
            $row = (array) $this->connection->selectOne("SHOW {$name}");
            $settings[$name] = (string) ($row[$name] ?? '');
        }

        return $settings;
    }

    public function statementTimeout(): string
    {
        return ((array) $this->connection->selectOne('SHOW statement_timeout'))['statement_timeout'] ?? '';
    }

    public function tokenFor(User $user): string
    {
        return $this->tokens[$user->getKey()] ??= $user->createToken('worker-lifecycle')->plainTextToken;
    }

    /**
     * @param  array<string, mixed>  $params
     * @return TestResponse<Response>
     */
    public function request(string $method, string $path, array $params, User $user): TestResponse
    {
        $content = in_array($method, ['POST', 'PATCH', 'PUT'], true) ? (string) json_encode($params) : null;

        $request = Request::create(
            'http://localhost'.$path,
            $method,
            $method === 'GET' ? $params : [],
            [],
            [],
            [
                'HTTP_AUTHORIZATION' => 'Bearer '.$this->tokenFor($user),
                'HTTP_X_TENANT_ID' => '1',
                'HTTP_ACCEPT' => 'application/json',
                'CONTENT_TYPE' => 'application/json',
            ],
            $content
        );
        $this->lastRequest = $request;
        app()->instance('request', $request);

        $kernel = app(Kernel::class);
        $response = $kernel->handle($request);
        $kernel->terminate($request, $response);

        return new TestResponse($response);
    }

    /**
     * @param  array<string, mixed>  $source
     * @return TestResponse<Response>
     */
    public function faultRequest(User $user, array $source): TestResponse
    {
        return $this->request('POST', '/api/v1/builder/admin/bindings/resolve', [
            'locale' => 'en',
            'sources' => [$source],
        ], $user);
    }

    public function transactionLevel(): int
    {
        return $this->connection->transactionLevel();
    }
}
