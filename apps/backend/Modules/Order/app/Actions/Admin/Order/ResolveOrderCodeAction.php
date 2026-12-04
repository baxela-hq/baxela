<?php

namespace Modules\Order\Actions\Admin\Order;

use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Support\Facades\Auth;
use Modules\Core\Contracts\Gateways\Auth\AccessGatewayInterface;
use Modules\Core\Contracts\Gateways\Tenant\TenantGatewayInterface;
use Modules\Core\Schemas\Shared\TenantColumn;
use Modules\Core\Support\Tenancy\CentralOperations;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Order\Exceptions\OrderException;
use Modules\Order\Models\Order;
use Modules\Order\Operations\ResolveOrderCodeOperation;
use Modules\Order\Schemas\Order\OrderSchema;

use function app;
use function config;

/**
 * The ONE narrow workflow that may resolve an installation-wide order
 * code across stores (multi-tenancy §6.9, rev 4.3 F6 + rev 4.5 F5):
 *
 *  1. central read `order.lookup`: code → (id, tenant_id, user_id) ONLY —
 *     ids, never order content;
 *  2. authorize: the platform super-admin; the order's customer (global
 *     user-id match on the resolved row); or store staff — active
 *     membership in the order's store, the order-view permission, and
 *     the resolved store equal to the caller's active one. Anything else
 *     stops with 404;
 *  3. runForTenant + load the order under the full scope;
 *  4. return only the audience's fields.
 *
 * To a requester who already knows the code and is its customer or the
 * super-admin, this discloses nothing beyond "this code exists".
 */
class ResolveOrderCodeAction
{
    public function __construct(private readonly CentralOperations $central) {}

    /**
     * @return array<string, mixed> the audience's order fields
     *
     * @throws OrderException 404 when the code resolves nowhere or the
     *                        caller is unauthorized
     */
    public function handle(string $orderCode): array
    {
        /** @var list<array{id: int, tenant_id: int, user_id: int}> $rows */
        $rows = $this->central->run(
            new ResolveOrderCodeOperation($orderCode),
            static::class.': order-code lookup',
        );

        $user = Auth::user();

        if ($rows === [] || ! $this->authorized($user, $rows)) {
            throw OrderException::orderNotFound();
        }

        // Codes are installation-unique (§4.5 class S): exactly one row.
        $resolved = $rows[0];

        /** @var Order|null $order */
        $order = app(TenantContext::class)->runForTenant(
            $resolved['tenant_id'],
            fn (): ?Order => Order::query()->find($resolved['id']),
        );

        if ($order === null) {
            throw OrderException::orderNotFound();
        }

        return [
            OrderSchema::ID => (int) $order->getKey(),
            OrderSchema::ORDER_CODE => (string) $order->{OrderSchema::ORDER_CODE},
            OrderSchema::STATUS => $order->{OrderSchema::STATUS}->value,
            OrderSchema::USER_ID => (int) $order->{OrderSchema::USER_ID},
        ];
    }

    /**
     * Step 2 — the three legitimate audiences, nothing else.
     *
     * @param  list<array{id: int, tenant_id: int, user_id: int}>  $rows
     */
    private function authorized(?Authenticatable $user, array $rows): bool
    {
        if ($user === null) {
            return false;
        }

        $access = app(AccessGatewayInterface::class);

        if ($access->isPlatformSuperAdmin($user)) {
            return true;
        }

        $userId = (int) $user->getAuthIdentifier();

        // The order's own customer: a global user-id match on the
        // resolved row — no tenant needed.
        foreach ($rows as $row) {
            if ($row['user_id'] === $userId) {
                return true;
            }
        }

        // Store staff: the resolved store equals the caller's active one,
        // the caller holds an active membership there, and carries the
        // order-view permission — never another store's code.
        $tenantId = $rows[0]['tenant_id'];
        $context = app(TenantContext::class);

        if ($context->tenantId() !== $tenantId
            || ! app(TenantGatewayInterface::class)->isMembershipActive($userId, $tenantId)) {
            return false;
        }

        return $access->userCan($user, (string) config('order.lookup.staff_permission', 'order.admin.orders.show'));
    }

    /**
     * Runs inside CentralOperations::run() — MODE_CENTRAL, the one
     * sanctioned cross-store read: code → (id, tenant_id, user_id), never
     * order content.
     *
     * @return list<array{id: int, tenant_id: int, user_id: int}>
     */
    public function execute(ResolveOrderCodeOperation $operation): array
    {
        return Order::query()
            ->withoutEagerLoads()
            ->where(OrderSchema::ORDER_CODE, $operation->orderCode)
            ->get([OrderSchema::ID, TenantColumn::TENANT_ID, OrderSchema::USER_ID])
            ->map(static fn (Order $order): array => [
                'id' => (int) $order->getKey(),
                'tenant_id' => (int) $order->getAttribute(TenantColumn::TENANT_ID),
                'user_id' => (int) $order->getAttribute(OrderSchema::USER_ID),
            ])
            ->all();
    }
}
