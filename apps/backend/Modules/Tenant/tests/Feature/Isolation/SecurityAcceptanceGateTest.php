<?php

use Illuminate\Contracts\Broadcasting\Broadcaster as BroadcasterContract;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Modules\Auth\Models\Permission;
use Modules\Auth\Models\User;
use Modules\Catalog\Models\Category;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Schemas\Product\ProductSchema;
use Modules\Catalog\Schemas\Product\ProductStatusEnum;
use Modules\Catalog\Schemas\Product\ProductTranslationSchema;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Media\Models\Media;
use Modules\Notification\Support\BroadcastChannels;
use Modules\Order\Models\Order;
use Modules\Order\Models\OrderInvoice;
use Modules\Order\Schemas\Document\DocumentSequenceTypeEnum;
use Modules\Order\Support\DocumentNumberService;
use Modules\Payment\Models\PaymentDriverCredential;
use Modules\Tenant\Models\Tenant;
use Modules\Tenant\Models\TenantMembership;
use Modules\Tenant\Schemas\Tenant\TenantSchema;
use Modules\Tenant\Tests\Feature\HelperTrait;
use Modules\User\Models\Address;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

/**
 * The plan's final adversarial security gate (§8 Phase 8, §10 rows 35–38, 54–55, 73).
 *
 * Every test runs against a **production-like** tenancy config: an empty
 * fallback host list. An unknown host must 404 (never fall back to the
 * default store), and every resource class below must deny cross-store
 * access with a 404/403 envelope, never the other store's data.
 */
beforeEach(function () {
    $this->productionLikeTenancy();
    $this->registerProbeRoutes();
});

/** A member with the store's owner role (the module wildcards). */
function gateOwner(Tenant $tenant): User
{
    $user = User::factory()->active()->create();

    app(TenantContext::class)->runForTenant((int) $tenant->getKey(), function () use ($tenant, $user): void {
        TenantMembership::query()->create([
            'tenant_id' => $tenant->getKey(),
            'user_id' => $user->getKey(),
            'status' => 'active',
            'is_owner' => true,
            'joined_at' => now(),
        ]);
    });

    $access = app(AccessGatewayInterface::class);
    $roleId = $access->seedTenantRoles((int) $tenant->getKey());
    $access->assignTenantRole((int) $user->getKey(), (int) $tenant->getKey(), $roleId);

    return $user;
}

/** A published, in-stock product with a translation slug, under one store. */
function gateProduct(int $tenantId, string $slug): Product
{
    return app(TenantContext::class)->runForTenant($tenantId, function () use ($slug): Product {
        $product = Product::factory()->create([
            ProductSchema::STATUS => ProductStatusEnum::IN_STOCK,
            ProductSchema::IS_PUBLISHED => true,
        ]);

        $product->translations()->create([
            ProductTranslationSchema::LANGUAGE_ID => 1,
            ProductTranslationSchema::TITLE => 'Gate '.$slug,
            ProductTranslationSchema::SLUG => $slug,
            ProductTranslationSchema::CONTENT => 'Body',
        ]);

        return $product;
    });
}

it('fails an unknown host closed under the gate config (row 5)', function () {
    $this->getJson($this->onHost('unknown.example.test', $this->probeContext()))
        ->assertNotFound()
        ->assertJsonPath('code', 'core.tenant.not_found')
        ->assertJsonPath('meta.reason', 'unknown_host');
});

it('denies cross-store product list, read, update and delete (rows 35–38)', function () {
    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    $productA = gateProduct((int) $a->getKey(), 'a-only-product');
    $productB = gateProduct((int) $b->getKey(), 'b-only-product');

    // Public reads follow the Host, never the other store's rows.
    $this->getJson('http://b.test/api/v1/catalog/public/products')
        ->assertOk()
        ->assertJsonPath('data.0.id', $productB->getKey())
        ->assertJsonMissingPath('data.1');
    $this->getJson('http://a.test/api/v1/catalog/public/products/'.$productB->getKey())
        ->assertNotFound();

    $staffB = gateOwner($b);
    $this->actingAs($staffB, 'sanctum');

    // Admin read of A's product under store B: 404.
    $this->getJson('api/v1/catalog/admin/products/'.$productA->getKey(), [
        'X-Tenant-Id' => (string) $b->getKey(),
    ])->assertNotFound();

    // Update/delete never reach A's row (the scoped query matches nothing).
    $context = app(TenantContext::class);

    $updated = $context->runForTenant((int) $b->getKey(), fn (): int => Product::query()
        ->whereKey($productA->getKey())
        ->update([ProductSchema::IS_PUBLISHED => false]));
    $deleted = $context->runForTenant((int) $b->getKey(), fn (): int => Product::query()
        ->whereKey($productA->getKey())
        ->delete());

    // Categories are the same store-owned resource class.
    $categoryA = $context->runForTenant((int) $a->getKey(), fn (): Category => Category::factory()->create());

    expect($context->runForTenant((int) $b->getKey(), fn (): ?Category => Category::query()->find($categoryA->getKey())))->toBeNull()
        ->and($updated)->toBe(0)
        ->and($deleted)->toBe(0)
        ->and($productA->fresh()?->{ProductSchema::IS_PUBLISHED})->toBeTrue();
});

it('streams only the active store in a catalog export (row 37 export)', function () {
    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    $productA = gateProduct((int) $a->getKey(), 'export-a-only');
    $productB = gateProduct((int) $b->getKey(), 'export-b-only');

    $staffB = gateOwner($b);
    $this->actingAs($staffB, 'sanctum');

    $content = $this->get('api/v1/catalog/admin/data/export', [
        'X-Tenant-Id' => (string) $b->getKey(),
    ])->assertOk()->streamedContent();

    expect($content)->toContain('"source_id":'.$productB->getKey())
        ->and($content)->not->toContain('"source_id":'.$productA->getKey());
});

it('denies cross-store order lookup and payment credentials (rows 25, 38)', function () {
    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    $staffA = gateOwner($a);
    $staffB = gateOwner($b);

    $context = app(TenantContext::class);

    $context->runForTenant((int) $a->getKey(), function (): void {
        Order::query()->create([
            'order_code' => 'GATE-A-1',
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'user_id' => User::factory()->active()->create()->getKey(),
        ]);
    });

    // Store B staff cannot resolve store A's installation-wide order code.
    $this->actingAs($staffB, 'sanctum')
        ->postJson('api/v1/order/admin/orders/resolve-code', ['order_code' => 'GATE-A-1'], [
            'X-Tenant-Id' => (string) $b->getKey(),
        ])
        ->assertNotFound();

    // Store A staff can.
    $this->actingAs($staffA, 'sanctum')
        ->postJson('api/v1/order/admin/orders/resolve-code', ['order_code' => 'GATE-A-1'], [
            'X-Tenant-Id' => (string) $a->getKey(),
        ])
        ->assertOk()
        ->assertJsonPath('data.order_code', 'GATE-A-1');

    // Per-store payment credentials: A stores a secret, B sees 'none'.
    $context->runForTenant((int) $a->getKey(), function (): void {
        PaymentDriverCredential::query()->create([
            'driver' => 'stripe',
            'key' => 'secret',
            'value' => 'sk_test_gate_only',
            'enabled' => true,
            'credential_version' => 1,
        ]);
    });

    $this->actingAs($staffA, 'sanctum');
    /** @var array<int, array<string, mixed>> $aCredentials */
    $aCredentials = $this->getJson('api/v1/payment/admin/credentials', [
        'X-Tenant-Id' => (string) $a->getKey(),
    ])->assertOk()->json('data');

    $this->actingAs($staffB, 'sanctum');
    /** @var array<int, array<string, mixed>> $bCredentials */
    $bCredentials = $this->getJson('api/v1/payment/admin/credentials', [
        'X-Tenant-Id' => (string) $b->getKey(),
    ])->assertOk()->json('data');

    $aStripe = collect($aCredentials)->firstWhere('driver', 'stripe');
    $bStripe = collect($bCredentials)->firstWhere('driver', 'stripe');

    expect($aStripe['keys']['secret'])->toBe('stored')
        ->and($bStripe['keys']['secret'])->not->toBe('stored');
});

it('keeps the customer address book global per customer and private otherwise (row 73)', function () {
    $this->createTenant('acme', 'a.test');
    $this->createTenant('beta', 'b.test');

    $customer = User::factory()->active()->create();
    $own = Address::factory()->create(['user_id' => $customer->getKey()]);
    $otherUser = User::factory()->active()->create();
    $other = Address::factory()->create(['user_id' => $otherUser->getKey()]);

    $this->actingAs($customer, 'sanctum');

    // The user-owned profile table has no tenant column: the same customer
    // reads their own book in either store.
    $this->getJson('http://a.test/api/v1/user/user/addresses')
        ->assertOk()
        ->assertJsonPath('data.0.id', $own->getKey());
    $this->getJson('http://b.test/api/v1/user/user/addresses')
        ->assertOk()
        ->assertJsonPath('data.0.id', $own->getKey());

    // Another customer's address never resolves, whatever the store.
    $this->getJson('http://a.test/api/v1/user/user/addresses/'.$other->getKey())
        ->assertNotFound();
    $this->getJson('http://b.test/api/v1/user/user/addresses/'.$other->getKey())
        ->assertNotFound();
});

it('keeps media records per store (row 37 media)', function () {
    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    $staffA = gateOwner($a);
    $staffB = gateOwner($b);
    $context = app(TenantContext::class);

    $mediaA = $context->runForTenant((int) $a->getKey(), fn (): Media => Media::factory()->create());
    $mediaB = $context->runForTenant((int) $b->getKey(), fn (): Media => Media::factory()->create());

    $this->actingAs($staffA, 'sanctum');
    /** @var array<int, array<string, mixed>> $mediaDataA */
    $mediaDataA = $this->getJson('api/v1/media/admin/media', [
        'X-Tenant-Id' => (string) $a->getKey(),
    ])->assertOk()->json('data');
    $idsA = collect($mediaDataA)->pluck('id')->all();

    $this->actingAs($staffB, 'sanctum');
    /** @var array<int, array<string, mixed>> $mediaDataB */
    $mediaDataB = $this->getJson('api/v1/media/admin/media', [
        'X-Tenant-Id' => (string) $b->getKey(),
    ])->assertOk()->json('data');
    $idsB = collect($mediaDataB)->pluck('id')->all();

    expect($idsA)->toBe([$mediaA->getKey()])
        ->and($idsB)->toBe([$mediaB->getKey()]);
});

it('denies cross-store private channel subscriptions (row 35)', function () {
    config([
        'broadcasting.default' => 'reverb',
        'broadcasting.connections.reverb' => [
            'driver' => 'reverb',
            'key' => 'gate-key',
            'secret' => 'gate-secret',
            'app_id' => 'gate-app',
            'options' => ['host' => 'localhost', 'port' => 8080, 'scheme' => 'http'],
        ],
    ]);

    $this->app->forgetInstance(BroadcasterContract::class);
    BroadcastChannels::register();

    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    $member = gateOwner($a);

    $this->actingAs($member, 'sanctum');

    // Editing the tenant segment of the channel must not grant the stream.
    $this->postJson('api/v1/notification/broadcasting/auth', [
        'channel_name' => "private-tenant.{$b->getKey()}.notification.user.{$member->getKey()}",
        'socket_id' => '1.1',
    ])->assertForbidden();

    $this->postJson('api/v1/notification/broadcasting/auth', [
        'channel_name' => "private-tenant.{$a->getKey()}.notification.user.{$member->getKey()}",
        'socket_id' => '1.1',
    ])->assertOk();
});

it('keeps platform job records and document files out of store reach (rows 38, 54)', function () {
    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    $staffA = gateOwner($a);
    $staffB = gateOwner($b);

    // Failed jobs are a platform surface: no store role reaches them.
    $this->actingAs($staffA, 'sanctum');
    $this->getJson('api/v1/core/admin/failed-jobs', ['X-Tenant-Id' => (string) $a->getKey()])
        ->assertForbidden();

    $this->actingAs($this->superAdminUser(), 'sanctum');
    $this->getJson('api/v1/core/admin/failed-jobs', ['X-Tenant-Id' => (string) $a->getKey()])
        ->assertOk();

    $context = app(TenantContext::class);

    $invoiceId = $context->runForTenant((int) $a->getKey(), function () use ($a): int {
        $order = Order::query()->create([
            'order_code' => 'GATE-INV-1',
            'status' => 'processing',
            'payment_status' => 'paid',
            'user_id' => User::factory()->active()->create()->getKey(),
        ]);

        $invoice = OrderInvoice::query()->create([
            'order_id' => $order->getKey(),
            'number' => app(DocumentNumberService::class)->next(DocumentSequenceTypeEnum::INVOICE),
            'issued_at' => now(),
            'currency_code' => 'USD',
            'billing_address' => ['line1' => 'Main St 1'],
            'buyer_identity' => ['name' => 'Customer'],
            'seller_identity' => ['name' => 'Store'],
            'pdf_status' => 'ready',
            'pdf_disk' => 'local',
            'pdf_path' => 'tenants/'.$a->getKey().'/documents/INV-2026-000001.pdf',
        ]);

        return (int) $invoice->getKey();
    });

    // Store A's PDF requested by store B staff: the scoped model 404s.
    $this->actingAs($staffB, 'sanctum')
        ->getJson('api/v1/order/admin/invoices/'.$invoiceId.'/pdf', [
            'X-Tenant-Id' => (string) $b->getKey(),
        ])
        ->assertNotFound();
});

it('refuses forged identity, host spoofing, suspended stores and revoked membership', function () {
    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    gateProduct((int) $a->getKey(), 'spoof-a');
    gateProduct((int) $b->getKey(), 'spoof-b');

    // Forged X-Tenant-Id without a membership: the admin boundary refuses.
    $outsider = User::factory()->active()->create();
    $this->actingAs($outsider, 'sanctum');
    $this->getJson('api/v1/catalog/admin/products', ['X-Tenant-Id' => (string) $a->getKey()])
        ->assertForbidden();

    // X-Forwarded-Host cannot switch a public route's store: Host wins.
    $this->getJson('http://a.test/api/v1/catalog/public/products', [
        'X-Forwarded-Host' => 'b.test',
    ])->assertOk()->assertJsonPath('data.0.slug', 'spoof-a');

    // A suspended store is closed to public reads and store staff.
    $suspended = $this->createTenant('suspended', 's.test', TenantSchema::STATUS_SUSPENDED);
    $this->getJson($this->onHost('s.test', $this->probeContext()))
        ->assertForbidden()
        ->assertJsonPath('code', 'core.tenant.suspended');

    $staffS = gateOwner($suspended);
    $this->actingAs($staffS, 'sanctum');
    $this->getJson('api/v1/tenant/admin/memberships', ['X-Tenant-Id' => (string) $suspended->getKey()])
        ->assertForbidden();

    // The platform super-admin retains access.
    $this->actingAs($this->superAdminUser(), 'sanctum');
    $this->getJson('api/v1/tenant/admin/memberships', ['X-Tenant-Id' => (string) $suspended->getKey()])
        ->assertOk();

    // Membership revoked mid-session: the very next request is refused.
    $staffA = gateOwner($a);
    $this->actingAs($staffA, 'sanctum');
    $this->getJson('api/v1/tenant/admin/memberships', ['X-Tenant-Id' => (string) $a->getKey()])
        ->assertOk();

    TenantMembership::query()
        ->where('tenant_id', $a->getKey())
        ->where('user_id', $staffA->getKey())
        ->update(['status' => 'suspended']);

    $this->getJson('api/v1/tenant/admin/memberships', ['X-Tenant-Id' => (string) $a->getKey()])
        ->assertForbidden();

});

it('locks the phase 6 and phase 7 review items', function () {
    // Phase 6: return_origin is not mapped from any HTTP surface.
    $offenders = [];

    foreach ([app_path(), base_path('Modules')] as $root) {
        foreach (File::allFiles($root) as $file) {
            if ($file->getExtension() !== 'php' || str_contains($file->getPathname(), '/tests/')) {
                continue;
            }

            $relative = str_replace(base_path().'/', '', $file->getPathname());
            $isHttpSurface = str_contains($relative, 'Http/Requests/')
                || str_contains($relative, 'Http/Controllers/')
                || str_contains($relative, 'routes/');

            if ($isHttpSurface && str_contains(File::get($file->getPathname()), 'return_origin')) {
                $offenders[] = $relative;
            }
        }
    }

    expect($offenders)->toBe([]);

    // Phase 7: a fresh sync creates no assignable extension permission row.
    $this->artisan('auth:sync-permissions')->assertExitCode(0);

    expect(Permission::query()->where('name', 'like', 'core.admin.extensions.%')->exists())->toBeFalse();
});
it('pins a machine token to its store, ignoring tenant headers', function () {
    $a = $this->createTenant('acme', 'a.test');
    $b = $this->createTenant('beta', 'b.test');
    $productA = gateProduct((int) $a->getKey(), 'machine-a');
    $productB = gateProduct((int) $b->getKey(), 'machine-b');

    $token = $this->machineToken($this->plainUser(), (int) $a->getKey());

    /** @var array<int, array<string, mixed>> $machineData */
    $machineData = $this->withToken($token)
        ->getJson('api/v1/webhooks/machine/products', ['X-Tenant-Host' => 'b.test'])
        ->assertOk()
        ->json('data');
    $ids = collect($machineData)->pluck('id')->all();

    expect($ids)->toContain($productA->getKey())
        ->and($ids)->not->toContain($productB->getKey());
});
