<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Auth\Models\User;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Order\Actions\Admin\Order\ResolveOrderCodeAction;
use Modules\Order\Exceptions\OrderException;
use Modules\Order\Models\Order;
use Modules\Order\Models\OrderInvoice;
use Modules\Order\Schemas\Document\DocumentSequenceTypeEnum;
use Modules\Order\Support\DocumentNumberService;
use Modules\Tenant\Models\TenantMembership;
use Modules\Tenant\Tests\Feature\HelperTrait;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

/**
 * Order documents under multi-tenancy (§6.9, rows 53/54/107): sequences
 * and document numbers are per store; order codes stay
 * installation-wide; PDF artifacts are store-pathed and downloads
 * resolve through scoped models.
 */
it('gives each store its own independent document numbering (row 53)', function () {
    $acme = $this->createTenant('acme');
    $beta = $this->createTenant('beta');

    $context = app(TenantContext::class);

    $acmeNumber = $context->runForTenant((int) $acme->getKey(), fn (): string => app(DocumentNumberService::class)->next(DocumentSequenceTypeEnum::INVOICE));
    $betaNumber = $context->runForTenant((int) $beta->getKey(), fn (): string => app(DocumentNumberService::class)->next(DocumentSequenceTypeEnum::INVOICE));

    // The same document number may exist in both stores; the sequences
    // are independent (each store starts at 1 for the type/year).
    expect($acmeNumber)->toBe($betaNumber)
        ->and($acmeNumber)->toMatch('/^INV-\d{4}-\d{6}$/');

    // The same store may not reuse the sequence position: the next
    // number increments within its own store only.
    $acmeSecond = $context->runForTenant((int) $acme->getKey(), fn (): string => app(DocumentNumberService::class)->next(DocumentSequenceTypeEnum::INVOICE));
    $betaSecond = $context->runForTenant((int) $beta->getKey(), fn (): string => app(DocumentNumberService::class)->next(DocumentSequenceTypeEnum::INVOICE));

    expect($acmeSecond)->not->toBe($acmeNumber)
        ->and($betaSecond)->not->toBe($betaNumber)
        ->and($acmeSecond)->toBe($betaSecond);
});

it('resolves a store document download only inside its store (row 54)', function () {
    $acme = $this->createTenant('acme');

    $context = app(TenantContext::class);

    $invoiceId = $context->runForTenant((int) $acme->getKey(), function () use ($acme): int {
        $customer = User::factory()->active()->create();

        $order = Order::query()->create([
            'order_code' => 'RC-INV-BASE',
            'status' => 'processing',
            'payment_status' => 'paid',
            'user_id' => $customer->getKey(),
        ]);

        // A resolved document row with a store-pathed artifact: the
        // download endpoint resolves through the scoped model, so a
        // foreign store never resolves the row even given the file name.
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
            'pdf_path' => 'tenants/'.$acme->getKey().'/documents/INV-2026-000001.pdf',
        ]);

        return (int) $invoice->getKey();
    });

    // Store B (context switched) cannot resolve store A's invoice id.
    $beta = $this->createTenant('beta');
    $found = app(TenantContext::class)->runForTenant((int) $beta->getKey(), fn (): ?OrderInvoice => OrderInvoice::query()->find($invoiceId));

    expect($found)->toBeNull();

    // …while its own store still resolves it.
    $own = app(TenantContext::class)->runForTenant((int) $acme->getKey(), fn (): ?OrderInvoice => OrderInvoice::query()->find($invoiceId));

    expect($own)->not->toBeNull();
});

it('authorizes the order-code lookup per the §6.9 contract (row 107)', function () {
    $acme = $this->createTenant('acme');
    $beta = $this->createTenant('beta');

    $context = app(TenantContext::class);

    [$staffAcme, $customer, $code] = $context->runForTenant((int) $acme->getKey(), function () use ($acme): array {
        // The order belongs to store A; its code is installation-wide.
        $customer = User::factory()->active()->create();

        Order::query()->create([
            'order_code' => 'RC-LOOKUP-1',
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'user_id' => $customer->getKey(),
        ]);

        // Staff of store A: membership + the seeded owner role (which
        // carries the order wildcards).
        $staff = User::factory()->active()->create();
        TenantMembership::query()->create([
            'tenant_id' => $acme->getKey(),
            'user_id' => $staff->getKey(),
            'status' => 'active',
            'is_owner' => true,
            'joined_at' => now(),
        ]);

        $access = app(AccessGatewayInterface::class);
        $ownerRoleId = $access->seedTenantRoles((int) $acme->getKey());
        $access->assignTenantRole((int) $staff->getKey(), (int) $acme->getKey(), $ownerRoleId);

        return [$staff, $customer, 'RC-LOOKUP-1'];
    });

    $action = app(ResolveOrderCodeAction::class);

    // Staff inside their own store: allowed (the resolved store equals
    // the active one).
    $context->forTenant((int) $acme->getKey());
    $this->actingAs($staffAcme, 'sanctum');
    $fields = $action->handle($code);
    expect($fields['order_code'])->toBe($code);

    // Staff of store B (or anyone outside the store): 404 — never
    // another store's code.
    $context->forTenant((int) $beta->getKey());
    expect(fn () => $action->handle($code))->toThrow(OrderException::class);

    // The order's own customer: allowed from anywhere — a global
    // user-id match, no tenant needed.
    $this->actingAs($customer, 'sanctum');
    $context->forTenant((int) $beta->getKey());
    expect($action->handle($code)['order_code'])->toBe($code);

    // The super-admin: allowed from anywhere.
    $admin = User::factory()->superAdmin()->create();
    $this->actingAs($admin, 'sanctum');
    $context->forTenant((int) $beta->getKey());
    expect($action->handle($code)['order_code'])->toBe($code);

    $context->reset();
});
