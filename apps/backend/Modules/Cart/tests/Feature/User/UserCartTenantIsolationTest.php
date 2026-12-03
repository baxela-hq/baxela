<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Auth\Models\User;
use Modules\Cart\Models\Cart;
use Modules\Cart\Schemas\Cart\CartSchema;
use Modules\Cart\Tests\Feature\HelperTrait;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Tenant\Models\Tenant;
use Modules\Tenant\Models\TenantDomain;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

/**
 * Multi-tenancy phase 6, Batch 4: one global customer account, but carts
 * are store-owned. Signing in on either storefront must surface only that
 * store's cart — the account itself is shared, the baskets are not.
 */
it("keeps one global customer's carts per store", function () {
    config([
        'core.tenancy.fallback_hosts' => '',
        'core.tenancy.central_hosts' => 'api.example.test',
    ]);

    $makeStore = function (string $slug, string $domain): Tenant {
        $tenant = Tenant::query()->create([
            'name' => ucfirst($slug),
            'slug' => $slug,
            'email' => $slug.'@example.test',
            'status' => 'active',
        ]);

        TenantDomain::query()->create([
            'tenant_id' => $tenant->id,
            'domain' => $domain,
            'status' => 'verified',
            'is_primary' => true,
            'verified_at' => now(),
        ]);

        return $tenant;
    };

    $storeA = $makeStore('store-a', 'shop-a.test');
    $storeB = $makeStore('store-b', 'shop-b.test');

    $context = app(TenantContext::class);
    $customer = User::factory()->active()->create();

    // The same customer fills a basket on each store's storefront.
    $cartA = $context->runForTenant((int) $storeA->getKey(), function () use ($customer): Cart {
        $variant = $this->variantWithStock(10);

        return $this->cartWithItem($customer, $variant->id, 2);
    });

    $cartB = $context->runForTenant((int) $storeB->getKey(), function () use ($customer): Cart {
        $variant = $this->variantWithStock(10);

        return $this->cartWithItem($customer, $variant->id, 3);
    });

    // Each store sees exactly its own cart for that same account.
    $visibleToA = $context->runForTenant(
        (int) $storeA->getKey(),
        fn (): array => Cart::query()->where(CartSchema::USER_ID, $customer->getKey())->pluck(CartSchema::ID)->all(),
    );
    $visibleToB = $context->runForTenant(
        (int) $storeB->getKey(),
        fn (): array => Cart::query()->where(CartSchema::USER_ID, $customer->getKey())->pluck(CartSchema::ID)->all(),
    );

    expect($visibleToA)->toBe([$cartA->getKey()])
        ->and($visibleToB)->toBe([$cartB->getKey()])
        ->and($visibleToA)->not->toBe($visibleToB);
});
