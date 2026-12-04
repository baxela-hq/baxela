<?php

namespace Modules\Payment\Gateways\Drivers;

use Illuminate\Http\Request;
use Modules\Core\Contracts\Gateways\Payment\ConfigurableDriver;
use Modules\Core\Contracts\Gateways\Payment\DTOs\PaymentGatewayResult;
use Modules\Core\Contracts\Gateways\Payment\DTOs\PaymentInitiateInput;
use Modules\Core\Contracts\Gateways\Payment\DTOs\PaymentRefundInput;
use Modules\Core\Contracts\Gateways\Payment\DTOs\PaymentRefundResult;
use Modules\Core\Contracts\Gateways\Payment\DTOs\WebhookResult;
use Modules\Core\Contracts\Gateways\Payment\PaymentCredentialResolverInterface;
use Modules\Core\Contracts\Gateways\Payment\RefundableDriver;
use Modules\Payment\Exceptions\PaymentException;
use Modules\Payment\Gateways\PaymentReturnUrl;
use Modules\Payment\Gateways\StripeCheckout;
use Modules\Payment\Schemas\Payment\PaymentStatusEnum;
use Stripe\Exception\SignatureVerificationException;
use Stripe\Webhook;
use UnexpectedValueException;

class StripePaymentDriver implements ConfigurableDriver, RefundableDriver
{
    public function __construct(
        private readonly PaymentCredentialResolverInterface $configs,
        protected StripeCheckout $stripe,
    ) {}

    public function credentialKeys(): array
    {
        // The API secret creates checkout sessions; the webhook secret
        // verifies the notifications that settle them. A driver that
        // can initiate but not verify payments is not operational.
        return ['secret', 'webhook_secret'];
    }

    public function initiate(PaymentInitiateInput $input): PaymentGatewayResult
    {
        $session = $this->stripe->createSession([
            'mode' => 'payment',
            'line_items' => [[
                'quantity' => 1,
                'price_data' => [
                    'currency' => strtolower((string) $input->currency),
                    // Stripe wants integer minor units (cents), built from
                    // the order currency's decimal places.
                    'unit_amount' => $this->minorUnits($input->amount, $input->currency_decimal_places ?? 2),
                    'product_data' => [
                        'name' => config('app.name').' '.$input->order_code,
                    ],
                ],
            ]],
            'client_reference_id' => (string) $input->payment_id,
            'metadata' => [
                'payment_id' => (string) $input->payment_id,
                'order_id' => (string) $input->order_id,
            ],
            'success_url' => $this->url('success_url', $input),
            'cancel_url' => $this->url('cancel_url', $input, 'cancel'),
        ], $input->idempotency_key);

        // The session id doubles as the stored transaction_id: every webhook
        // event for this checkout carries it at data.object.id.
        return new PaymentGatewayResult(
            redirect_url: $session->url,
            transaction_id: $session->id,
        );
    }

    public function handleWebhook(Request $request): WebhookResult
    {
        if ((string) $this->configs->credential('stripe', 'webhook_secret') === '') {
            // Without the signing secret every event would fail verification;
            // say so instead of reporting each one as invalid.
            throw PaymentException::gatewayUnconfigured();
        }

        try {
            $event = Webhook::constructEvent(
                $request->getContent(),
                (string) $request->header('Stripe-Signature'),
                (string) $this->configs->credential('stripe', 'webhook_secret'),
            );
        } catch (SignatureVerificationException|UnexpectedValueException) {
            throw PaymentException::webhookInvalid();
        }

        $session = $event->data?->object;

        if (is_null($session) || ! isset($session->id)) {
            throw PaymentException::webhookInvalid();
        }

        // Async methods (e.g. bank debits) also emit checkout.session.completed
        // while still unpaid — rejecting keeps the payment PENDING until their
        // terminal async_* event arrives.
        $status = match ($event->type) {
            'checkout.session.completed' => $session->payment_status === 'paid'
                ? PaymentStatusEnum::SUCCESS->value
                : throw PaymentException::webhookInvalid(),
            'checkout.session.async_payment_succeeded' => PaymentStatusEnum::SUCCESS->value,
            'checkout.session.async_payment_failed', 'checkout.session.expired' => PaymentStatusEnum::FAILED->value,
            default => throw PaymentException::webhookInvalid(),
        };

        return new WebhookResult(
            transaction_id: (string) $session->id,
            status: $status,
        );
    }

    public function refund(PaymentRefundInput $input): PaymentRefundResult
    {
        // The stored transaction_id is a Checkout Session: refunds operate
        // on its PaymentIntent. A session without one (unpaid, or an
        // unsupported flow) has nothing to refund — refuse explicitly.
        $session = $this->stripe->retrieveSession($input->transaction_id);

        $paymentIntentId = $session->payment_intent ?? null;

        if (is_null($paymentIntentId) || trim((string) $paymentIntentId) === '') {
            throw PaymentException::refundNotSupported();
        }

        $refund = $this->stripe->createRefund(array_filter([
            'payment_intent' => (string) $paymentIntentId,
            // Stripe wants integer minor units, built from the payment
            // currency's decimal places
            'amount' => $this->minorUnits($input->amount, $input->currency_decimal_places ?? 2),
        ]), $input->idempotency_key);

        return new PaymentRefundResult(transaction_id: $refund->id);
    }

    private function minorUnits(float $amount, int $decimalPlaces): int
    {
        return (int) round($amount * (10 ** $decimalPlaces));
    }

    private function url(string $key, PaymentInitiateInput $input, string $status = ''): string
    {
        return PaymentReturnUrl::resolve(
            $input,
            'payment.stripe.'.$key,
            $status,
        );
    }
}
