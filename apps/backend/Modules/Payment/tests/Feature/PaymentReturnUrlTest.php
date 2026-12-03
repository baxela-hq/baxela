<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Payment\Gateways\PaymentReturnUrl;
use Modules\Payment\Tests\Feature\HelperTrait;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('builds the return url from the resolved tenant primary domain and request locale', function () {
    $fixture = $this->tenantWithVerifiedDomains();

    // The env default must not win once a tenant domain is resolved.
    config([
        'payment.stripe.success_url' => 'http://localhost:3000/en/payment/return?order_code={order_code}',
    ]);

    $context = app(TenantContext::class);

    $url = $context->runForTenant(
        (int) $fixture['tenant']->getKey(),
        fn (): string => PaymentReturnUrl::resolve($this->paymentReturnInput('fa'), 'payment.stripe.success_url'),
    );

    expect($url)->toBe('https://shop-a.test/fa/payment/return?order_code=ABCD2345');
});

it('appends the cancel status for cancel urls', function () {
    $fixture = $this->tenantWithVerifiedDomains();
    $context = app(TenantContext::class);

    $url = $context->runForTenant(
        (int) $fixture['tenant']->getKey(),
        fn (): string => PaymentReturnUrl::resolve(
            $this->paymentReturnInput('de'),
            'payment.stripe.cancel_url',
            'cancel',
        ),
    );

    expect($url)->toBe('https://shop-a.test/de/payment/return?order_code=ABCD2345&status=cancel');
});

it('lets an explicit return origin win over the tenant domain', function () {
    $fixture = $this->tenantWithVerifiedDomains();
    $context = app(TenantContext::class);

    $url = $context->runForTenant(
        (int) $fixture['tenant']->getKey(),
        fn (): string => PaymentReturnUrl::resolve(
            $this->paymentReturnInput('en', 'https://explicit.example.test'),
            'payment.stripe.success_url',
        ),
    );

    expect($url)->toBe('https://explicit.example.test/en/payment/return?order_code=ABCD2345');
});

it('keeps the configured env url when no tenant domain is resolved', function () {
    config([
        'payment.stripe.success_url' => 'https://shop.test/en/payment/return?order_code={order_code}',
    ]);

    // Inactive tenant context: the fallback source is the explicit env value.
    app(TenantContext::class)->reset();

    $url = PaymentReturnUrl::resolve($this->paymentReturnInput('en'), 'payment.stripe.success_url');

    expect($url)->toBe('https://shop.test/en/payment/return?order_code=ABCD2345');
});
