<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Schemas\Product\ProductStatusEnum;
use Modules\Catalog\Search\MeilisearchSearchClient;
use Modules\Catalog\Search\ProductDocumentBuilder;
use Modules\Catalog\Search\ProductSearchQuery;
use Modules\Catalog\Search\ProductSearchResult;
use Modules\Catalog\Search\SearchClientInterface;
use Modules\Core\Exceptions\TenantContextMissingException;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Tenant\Tests\Feature\HelperTrait;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

/**
 * Fake engine boundary (the ProductIndexTest pattern): records submitted
 * documents per uid without speaking to real Meilisearch.
 */
final class TenantRecordingSearchClient implements SearchClientInterface
{
    /** @var list<array<string, mixed>> */
    public array $documents = [];

    public function configured(): bool
    {
        return true;
    }

    public function search(ProductSearchQuery $query): ProductSearchResult
    {
        return new ProductSearchResult([], 0, 0);
    }

    public function submitDocuments(string $indexUid, array $documents): string
    {
        $this->documents = [...$this->documents, ...$documents];

        return 'task-'.bin2hex(random_bytes(4));
    }

    public function submitDeletion(string $indexUid, int $productId): string
    {
        return 'task-'.bin2hex(random_bytes(4));
    }

    public function ensureIndex(string $indexUid): void {}

    public function deleteIndex(string $indexUid): void {}

    public function taskStatus(string $taskUid): string
    {
        return 'processed';
    }

    public function getDocument(string $indexUid, int $productId): ?array
    {
        return null;
    }

    public function awaitTask(string $taskUid): bool
    {
        return true;
    }
}

/**
 * Search isolation (multi-tenancy §6.8, §10 rows 55–57): documents carry
 * the store id; every query is filtered by the context store and fails
 * closed without one; a reindex over two stores leaves no document
 * without a tenant. The engine-side behavior (filter → only A's hits)
 * runs in the e2e workflow against real Meilisearch — here the boundary
 * contracts are proven against the RecordingSearchClient and the filter
 * composer.
 */

it('fails closed when a search is attempted without a tenant context (row 56)', function () {
    config(['catalog.search.host' => 'http://meili.test']);

    $client = app(SearchClientInterface::class);
    expect($client)->toBeInstanceOf(MeilisearchSearchClient::class);

    app(TenantContext::class)->reset();

    expect(fn () => $client->search(new ProductSearchQuery(
        term: 'shirt',
        indexUid: 'products_g1',
        titleAttribute: 'title_en',
        page: 1,
        perPage: 20,
    )))->toThrow(TenantContextMissingException::class);
});

it('composes the store filter as the first conjunct of every query (row 55 boundary)', function () {
    // No caller filters — the store filter alone.
    expect(MeilisearchSearchClient::storeFilter(7, ''))
        ->toBe('tenant_id = 7');

    // Caller filters narrow the store filter; the store condition leads.
    expect(MeilisearchSearchClient::storeFilter(7, 'category_ids = 3'))
        ->toBe('( tenant_id = 7 ) AND ( category_ids = 3 )');
});

it('stamps every document with its own store and reindex covers all stores (row 57)', function () {
    // Two stores, an identical product in each.
    $acme = $this->createTenant('acme');
    $beta = $this->createTenant('beta');

    $productIds = [];
    foreach ([$acme, $beta] as $tenant) {
        app(TenantContext::class)->runForTenant((int) $tenant->getKey(), function () use ($tenant, &$productIds): void {
            $product = Product::query()->create([
                'type' => 'variable',
                'status' => ProductStatusEnum::IN_STOCK,
                'is_published' => true,
                'base_price' => '25.00',
            ]);

            $doc = app(ProductDocumentBuilder::class)->build($product->fresh());

            expect($doc['tenant_id'])->toBe((int) $tenant->getKey());

            $productIds[] = (int) $product->getKey();
        });
    }

    // The reindex scan submits every store's documents into the shared
    // generation — none without a tenant, both stores present.
    $recording = new TenantRecordingSearchClient;
    $this->instance(SearchClientInterface::class, $recording);

    Artisan::call('catalog:reindex');

    expect($recording->documents)->not->toBeEmpty();

    $tenantIds = collect($recording->documents)
        ->pluck('tenant_id')
        ->map(static fn ($id) => (int) $id)
        ->unique()
        ->sort()
        ->values();

    expect($tenantIds->all())->toBe([(int) $acme->getKey(), (int) $beta->getKey()])
        ->and(collect($recording->documents)->every(
            static fn (array $doc): bool => isset($doc['tenant_id']) && (int) $doc['tenant_id'] > 0,
        ))->toBeTrue();
});
