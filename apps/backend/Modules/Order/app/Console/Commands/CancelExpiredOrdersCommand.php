<?php

namespace Modules\Order\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Modules\Core\Contracts\Events\Order\OrderCancelledEvent;
use Modules\Core\Contracts\Gateways\Discount\DiscountGatewayInterface;
use Modules\Core\Utils\Locale;
use Modules\Order\Models\Order;
use Modules\Order\Schemas\Order\OrderPaymentStatusEnum;
use Modules\Order\Schemas\Order\OrderSchema;
use Modules\Order\Schemas\Order\OrderStatusEnum;

class CancelExpiredOrdersCommand extends Command
{
    protected $signature = 'order:cancel-expired';

    protected $description = 'Cancel pending-payment orders past their expires_at and release their reserved stock';

    use RunsPerTenant;

    public function handle(): int
    {
        // Tenant fan-out (multi-tenancy §6.9): each store's rows — and its
        // runtime timezone, which decided expires_at at checkout — scope
        // this pass; the body runs per store under runForTenant.
        $cancelled = $this->perTenant(fn (): int => $this->cancelExpired());

        $total = array_sum($cancelled);

        if ($total > 0) {
            Log::info('Cancelled {count} expired order(s).', ['count' => $total]);
        }

        return self::SUCCESS;
    }

    /** One store's cancellation pass (runs under its tenant context). */
    private function cancelExpired(): int
    {
        $expiredOrders = Order::query()
            ->where(OrderSchema::STATUS, OrderStatusEnum::PENDING)
            ->where(OrderSchema::PAYMENT_STATUS, OrderPaymentStatusEnum::UNPAID)
            ->where(OrderSchema::EXPIRES_AT, '<', now())
            ->get();

        foreach ($expiredOrders as $order) {
            DB::transaction(function () use ($order): void {
                $order->{OrderSchema::STATUS} = OrderStatusEnum::CANCELLED;
                $order->save();

                // The coupon was never truly redeemed (payment never
                // completed) — release it in the same transaction so a
                // release failure rolls the cancellation back too
                if (! is_null($order->{OrderSchema::COUPON_ID})) {
                    app(DiscountGatewayInterface::class)->releaseRedemption((int) $order->{OrderSchema::ID});
                }

                event(OrderCancelledEvent::fill([
                    'id' => $order->{OrderSchema::ID},
                    'user_id' => $order->{OrderSchema::USER_ID},
                    'order_code' => $order->{OrderSchema::ORDER_CODE},
                    'status' => $order->{OrderSchema::STATUS}->value,
                    'reason' => 'expired',
                    'locale' => Locale::fromRequest(),
                ]));
            });
        }

        return $expiredOrders->count();
    }
}
