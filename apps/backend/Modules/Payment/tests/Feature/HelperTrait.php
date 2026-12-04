<?php

namespace Modules\Payment\Tests\Feature;

use Modules\Auth\Models\User;
use Modules\Core\Contracts\Gateways\Payment\DTOs\PaymentInitiateInput;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Order\Models\Order;
use Modules\Tenant\Models\Tenant;
use Modules\Tenant\Models\TenantDomain;

/**
 * Point the process tenant context at the same default-store row the
 * webhook route resolves. PostgreSQL sequences are not rolled back by
 * RefreshDatabase, so the row's id is not necessarily 1 by the time
 * these tests run; store rows must be stamped with the resolved id.
 */
function useDefaultWebhookTenant(): void
{
    $tenant = Tenant::query()->firstOrCreate(
        ['slug' => 'default'],
        ['name' => 'Default Store', 'email' => 'store@localhost', 'status' => 'active'],
    );

    app(TenantContext::class)->forTenant((int) $tenant->getKey());
}

trait HelperTrait
{
    public function useDefaultWebhookTenant(): void
    {
        useDefaultWebhookTenant();
    }

    /**
     * A store with a primary verified domain and a secondary one, so the
     * payment return-URL resolver's "primary first" assumption is
     * exercised, not assumed.
     *
     * @return array{tenant: Tenant, primary: TenantDomain}
     */
    public function tenantWithVerifiedDomains(): array
    {
        $tenant = Tenant::query()->create([
            'name' => 'Store A',
            'slug' => 'store-a',
            'email' => 'store-a@example.test',
            'status' => 'active',
        ]);

        $primary = TenantDomain::query()->create([
            'tenant_id' => $tenant->id,
            'domain' => 'shop-a.test',
            'status' => 'verified',
            'is_primary' => true,
            'verified_at' => now(),
        ]);

        TenantDomain::query()->create([
            'tenant_id' => $tenant->id,
            'domain' => 'www.shop-a.test',
            'status' => 'verified',
            'is_primary' => false,
            'verified_at' => now(),
        ]);

        return ['tenant' => $tenant, 'primary' => $primary];
    }

    public function paymentReturnInput(string $locale = 'fa', ?string $returnOrigin = null): PaymentInitiateInput
    {
        return new PaymentInitiateInput(
            payment_id: 9,
            order_id: 4,
            amount: 305.0,
            method: 'stripe',
            order_code: 'ABCD2345',
            currency: 'USD',
            currency_decimal_places: 2,
            locale: $locale,
            return_origin: $returnOrigin,
        );
    }

    public function baseUrl(string $endpoint): string
    {
        // The webhook routes carry {tenantSlug} (multi-tenancy §3.1 B2):
        // the tests resolve the seeded default store — production seeds
        // the same row (TenantDatabaseSeeder, §4.1).
        if (str_contains($endpoint, '/webhook/')) {
            $this->useDefaultWebhookTenant();
        }

        return 'api/v1/payment'.$endpoint;
    }

    public function superAdminUser(): User
    {
        return User::factory()->superAdmin()->create();
    }

    /**
     * An order for the payment ledger to reference.
     *
     * @return array{order: Order}
     */
    public function seedOrderWithPayment(): array
    {
        $customer = User::factory()->create();
        $order = Order::query()->create([
            'user_id' => $customer->id,
            'order_code' => 'PAY-TEST-0001',
            'status' => 'completed',
            'payment_status' => 'paid',
        ]);

        return ['order' => $order];
    }

    /**
     * Export through the module's own data endpoint and return the
     * decoded envelope.
     *
     * @return array<string, mixed>
     */
    public function exportedPaymentDataFile(): array
    {
        return json_decode(
            $this->getJson($this->baseUrl('/admin/data/export'))->assertOk()->streamedContent(),
            true
        );
    }
}
