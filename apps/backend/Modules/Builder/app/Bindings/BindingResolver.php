<?php

namespace Modules\Builder\Bindings;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Layout\BindingQueryValidator;
use Modules\Core\Contracts\Gateways\Bindings\CarouselBindingGatewayInterface;
use Modules\Core\Contracts\Gateways\Bindings\CatalogBindingGatewayInterface;
use Modules\Core\Contracts\Gateways\Bindings\ContentBindingGatewayInterface;
use Modules\Core\Contracts\Gateways\Bindings\MenuBindingGatewayInterface;
use Throwable;

/**
 * Resolves binding sources one after another, each in its own
 * transaction under its statement budget (plan §3.4). Sources are
 * assumed validated by the controller.
 */
class BindingResolver
{
    public function __construct(
        private readonly CatalogBindingGatewayInterface $catalog,
        private readonly ContentBindingGatewayInterface $content,
        private readonly MenuBindingGatewayInterface $menu,
        private readonly CarouselBindingGatewayInterface $carousel,
        private readonly BindingQueryValidator $validator,
    ) {}

    /**
     * @param  list<array{provider: string, query: array<string, mixed>}>  $sources
     * @return list<array{source: array{provider: string, query: array<string, mixed>}, status: string, items: list<array<string, mixed>>, reason: string|null}>
     */
    public function resolve(array $sources, string $locale, float $startedMs): array
    {
        $providerTimeoutMs = (float) config('builder.bindings.provider_timeout_ms', 1500);
        $deadlineMs = (float) config('builder.bindings.deadline_ms', 2500);
        $deadline = $startedMs + $deadlineMs;

        $results = [];
        $seen = [];

        foreach ($sources as $source) {
            $key = $this->sourceKey($source);
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;

            $now = BindingBudgets::nowMs();
            if ($deadline - $now <= 0) {
                $results[] = $this->result($source, 'unavailable', [], 'deadline_exceeded');

                continue;
            }

            $providerDeadline = min($now + $providerTimeoutMs, $deadline);
            $provider = (string) $source['provider'];
            /** @var array<string, mixed> $query */
            $query = $source['query'];

            try {
                $items = DB::transaction(function () use ($provider, $query, $locale, $providerDeadline): array {
                    $connection = DB::connection();
                    BindingBudgets::installOnce($connection);
                    BindingBudgets::activate($connection, new BindingBudget($providerDeadline));
                    try {
                        return $this->dispatch($provider, $query, $locale);
                    } finally {
                        BindingBudgets::deactivate();
                    }
                });
            } catch (BindingProviderTimeout) {
                $results[] = $this->result($source, 'unavailable', [], 'provider_timeout');

                continue;
            } catch (QueryException $e) {
                if ($this->isTimeoutCancellation($e)) {
                    $results[] = $this->result($source, 'unavailable', [], 'provider_timeout');
                } else {
                    report($e);
                    $results[] = $this->result($source, 'unavailable', [], 'provider_error');
                }

                continue;
            } catch (Throwable $e) {
                report($e);
                $results[] = $this->result($source, 'unavailable', [], 'provider_error');

                continue;
            }

            if (BindingBudgets::nowMs() > $providerDeadline) {
                $results[] = $this->result($source, 'unavailable', [], 'provider_timeout');

                continue;
            }

            $invalidReason = $this->validateItems($items, $provider);
            if ($invalidReason !== null) {
                $results[] = $this->result($source, 'invalid', [], $invalidReason);

                continue;
            }

            $results[] = $this->result(
                $source,
                $items === [] ? 'empty' : 'ready',
                $items,
                null
            );
        }

        return $results;
    }

    /**
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    private function dispatch(string $provider, array $query, string $locale): array
    {
        if ($provider === 'test.fault' && config('builder.test_faults', false)) {
            return $this->dispatchFault($query);
        }

        return match ($provider) {
            'catalog.products' => $this->catalog->listProductsForBinding($query, $locale),
            'catalog.categories' => $this->catalog->listCategoriesForBinding($query, $locale),
            'catalog.brands' => $this->catalog->listBrandsForBinding($query, $locale),
            'content.posts' => $this->content->listPostsForBinding($query, $locale),
            'navigation.menu' => $this->menu->listMenusForBinding($query, $locale),
            'carousel.slides' => $this->carousel->listCarouselsForBinding($query, $locale),
            default => $this->dispatchExtra($provider, $query, $locale),
        };
    }

    /**
     * Test-only fault provider (plan §12 H): modes memory, exit, slow.
     * Bound only while BUILDER_TEST_FAULTS is set.
     *
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    private function dispatchFault(array $query): array
    {
        $mode = (string) ($query['mode'] ?? 'memory');

        if ($mode === 'exit') {
            exit(0);
        }
        if ($mode === 'error') {
            throw new \RuntimeException('fault provider error');
        }
        if ($mode === 'wait') {
            usleep(2000000);

            return [];
        }
        if ($mode === 'wait-then-query') {
            DB::selectOne('select 1 as one');
            usleep(2000000);
            DB::selectOne('select 1 as one');

            return [];
        }
        if ($mode === 'fast') {
            DB::selectOne('select 1 as one');

            return [];
        }
        if ($mode === 'slow') {
            for ($i = 0; $i < 6; $i++) {
                DB::statement('SELECT pg_sleep(0.5)');
            }

            return [];
        }

        // memory: grow until PHP's memory limit ends the request.
        $blob = '';
        $i = 0;
        do {
            $blob .= str_repeat('x', 10 * 1024 * 1024);
            $i++;
        } while ($i < PHP_INT_MAX);

        return [];
    }

    /**
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    private function dispatchExtra(string $provider, array $query, string $locale): array
    {
        $app = app();
        if ($app->bound('builder.binding_handlers')) {
            /** @var array<string, callable> $handlers */
            $handlers = app('builder.binding_handlers');
            if (isset($handlers[$provider])) {
                /** @var list<array<string, mixed>> $items */
                $items = ($handlers[$provider])($query, $locale);

                return $items;
            }
        }

        throw new \InvalidArgumentException("Unknown binding provider [{$provider}].");
    }

    /** @param list<array<string, mixed>> $items */
    private function validateItems(array $items, string $provider): ?string
    {
        if ($this->validator->manifest($provider) === null) {
            return null;
        }

        $decoded = json_decode((string) json_encode($items), false);
        if (! is_array($decoded)) {
            return 'output.type';
        }

        foreach ($decoded as $item) {
            $codes = $this->validator->validateOutput($item, $provider);
            if ($codes !== []) {
                return $codes[0];
            }
        }

        return null;
    }

    private function isTimeoutCancellation(QueryException $e): bool
    {
        $sqlState = (string) ($e->errorInfo[0] ?? '');

        return $sqlState === '57014' || str_contains($e->getMessage(), '57014')
            || str_contains($e->getMessage(), 'canceling statement due to statement timeout');
    }

    /** @param array{provider: string, query: array<string, mixed>} $source */
    private function sourceKey(array $source): string
    {
        return $source['provider'].'|'.(string) json_encode($this->canonicalize($source['query']));
    }

    private function canonicalize(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }
        if (array_is_list($value)) {
            return array_map($this->canonicalize(...), $value);
        }
        ksort($value);

        $out = [];
        foreach ($value as $key => $item) {
            $out[$key] = $this->canonicalize($item);
        }

        return $out;
    }

    /**
     * @param  array{provider: string, query: array<string, mixed>}  $source
     * @param  list<array<string, mixed>>  $items
     * @return array{source: array{provider: string, query: array<string, mixed>}, status: string, items: list<array<string, mixed>>, reason: string|null}
     */
    private function result(array $source, string $status, array $items, ?string $reason): array
    {
        return [
            'source' => $source,
            'status' => $status,
            'items' => $items,
            'reason' => $reason,
        ];
    }
}
