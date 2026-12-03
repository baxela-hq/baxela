<?php

namespace Modules\Payment\Actions\User\Payment;

use Modules\Core\Contracts\Events\Payment\PaymentInitiatedEvent;
use Modules\Core\Contracts\Gateways\Order\OrderGatewayInterface;
use Modules\Core\Contracts\Gateways\Payment\DTOs\PaymentInitiateInput;
use Modules\Core\Support\Tenancy\IdempotencyIdentity;
use Modules\Core\Utils\Auth;
use Modules\Payment\DTOs\User\Payment\CreatePaymentOutput;
use Modules\Payment\Exceptions\PaymentException;
use Modules\Payment\Gateways\PaymentDriverManager;
use Modules\Payment\Http\Requests\User\Payment\PaymentRequest;
use Modules\Payment\Models\Payment;
use Modules\Payment\Models\PaymentMethod;
use Modules\Payment\Schemas\Payment\PaymentMethodSchema;
use Modules\Payment\Schemas\Payment\PaymentSchema;
use Modules\Payment\Schemas\Payment\PaymentStatusEnum;

class CreatePaymentAction
{
    public function __construct(protected Payment $model) {}

    /**
     * @throws PaymentException
     */
    public function handle(PaymentRequest $request): CreatePaymentOutput
    {
        $orderGateway = app(OrderGatewayInterface::class);
        $order = $orderGateway->getOrder($request->input(PaymentSchema::REQ_ORDER_CODE), Auth::id());
        if (! $order) {
            throw PaymentException::processInvalidOrder();
        }

        // getOrder() already rejects orders past their expires_at; a settled
        // order must not be paid again either.
        if (! $order->is_payable) {
            throw PaymentException::processInvalidOrder();
        }

        $method = (string) $request->input(PaymentSchema::METHOD);
        $driver = app(PaymentDriverManager::class)->forName($method);

        // The checkout picker only offers active methods, but a stale page
        // could still submit a method an admin just disabled.
        $methodRow = PaymentMethod::query()
            ->where(PaymentMethodSchema::METHOD, $method)
            ->first();

        if (! $methodRow?->{PaymentMethodSchema::IS_ACTIVE}) {
            throw PaymentException::methodInactive();
        }

        $orderId = $order->id;

        $payment = Payment::create([
            PaymentSchema::ORDER_ID => $orderId,
            PaymentSchema::METHOD => $method,
            PaymentSchema::STATUS => PaymentStatusEnum::PENDING,
            PaymentSchema::AMOUNT => $order->total_amount,
            PaymentSchema::CURRENCY_ID => $order->currency_id,
            PaymentSchema::CURRENCY_CODE => $order->currency_code,
            PaymentSchema::EXCHANGE_RATE => $order->display_fx_rate,
        ]);

        // Initiated after the row is committed: a gateway outage must not
        // roll the payment back mid-transaction — it stays PENDING and the
        // order expiry handles the rest.
        //
        // The return URL's store domain comes from the request's resolved
        // tenant (TenantContext, read inside the drivers); only the locale
        // segment travels here. app()->getLocale() is already the request's
        // preferred language (bootstrap/app.php sets it from Accept-Language).
        $result = $driver->initiate(new PaymentInitiateInput(
            payment_id: $payment->{PaymentSchema::ID},
            order_id: $orderId,
            amount: $order->total_amount,
            method: $method,
            order_code: $order->order_code,
            currency: $order->currency_code,
            currency_decimal_places: $order->currency_decimal_places,
            // §6.6: external effects reuse the same provider key after a
            // claim is reclaimed; the claim token must never appear here.
            idempotency_key: IdempotencyIdentity::providerKey($request, $method),
            locale: app()->getLocale(),
        ));

        if (! is_null($result->transaction_id)) {
            $payment->{PaymentSchema::TRANSACTION_ID} = $result->transaction_id;
            $payment->save();
        }

        event(PaymentInitiatedEvent::fill([
            PaymentSchema::ID => $payment->{PaymentSchema::ID},
            PaymentSchema::ORDER_ID => $orderId,
            PaymentSchema::AMOUNT => $payment->{PaymentSchema::AMOUNT},
            PaymentSchema::METHOD => $method,
            PaymentSchema::STATUS => PaymentStatusEnum::PENDING->value,
        ]));

        $paymentDto = new CreatePaymentOutput;
        $paymentDto->payment_id = (string) $payment->{PaymentSchema::ID};
        $paymentDto->payment_url = $result->redirect_url;

        return $paymentDto;
    }
}
