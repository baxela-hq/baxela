<?php

use Illuminate\Contracts\Redis\Factory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Redis;
use Modules\Auth\Exceptions\AuthException;
use Modules\Auth\Schemas\User\UserSchema;
use Modules\Auth\Support\Sso\BuilderTicketService;
use Modules\Auth\Tests\Feature\HelperTrait;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

function ticketService(): BuilderTicketService
{
    return app(BuilderTicketService::class);
}

function ticketKey(string $ticket): string
{
    return 'auth:sso:builder:'.hash('sha256', $ticket);
}

it('stores a ticket hashed with its bound user and store, never plaintext', function () {
    $user = $this->superAdminUser();
    $issued = ticketService()->issue($user, 7);

    expect($issued['ticket'])->toBeString()->toHaveLength(64)
        ->and($issued['expires_in'])->toBeInt()
        // The plaintext ticket must never be a Redis key or value.
        ->and(Redis::connection()->exists('auth:sso:builder:'.$issued['ticket']))->toBe(0)
        ->and(Redis::connection()->exists(ticketKey($issued['ticket'])))->toBe(1)
        // The value binds exactly the mint-time context.
        ->and(json_decode((string) Redis::connection()->get(ticketKey($issued['ticket'])), true))
        ->toBe(['user_id' => $user->getKey(), 'tenant_id' => 7]);
});

it('consumes a ticket exactly once, atomically', function () {
    $user = $this->superAdminUser();
    $ticket = ticketService()->issue($user, 1)['ticket'];

    expect(ticketService()->consume($ticket))->toBe(['user_id' => $user->getKey(), 'tenant_id' => 1])
        ->and(Redis::connection()->exists(ticketKey($ticket)))->toBe(0)
        ->and(ticketService()->consume($ticket))->toBeNull();
});

it('rejects a ticket that was never issued', function () {
    expect(ticketService()->consume(str_repeat('a', 64)))->toBeNull();
});

it('expires tickets after the configured TTL', function () {
    config(['auth.sso.ticket_ttl' => 1]);

    $ticket = ticketService()->issue($this->superAdminUser(), 1)['ticket'];

    sleep(2);

    expect(ticketService()->consume($ticket))->toBeNull();
});

it('fails closed when Redis is unavailable', function () {
    /** @var Factory&\Mockery\MockInterface $factory */
    $factory = Mockery::mock(Factory::class);
    $factory->shouldReceive('connection')->andThrow(new RuntimeException('redis down'));
    $this->app->instance(Factory::class, $factory);
    $service = new BuilderTicketService($factory);

    try {
        $service->issue($this->superAdminUser(), 1);
        $this->fail('issue() must fail closed');
    } catch (AuthException $e) {
        expect($e->code)->toBe('auth.sso.unavailable')
            ->and($e->httpStatus)->toBe(503);
    }

    try {
        $service->consume(str_repeat('b', 64));
        $this->fail('consume() must fail closed');
    } catch (AuthException $e) {
        expect($e->getCode())->toBe('auth.sso.unavailable');
    }
});

it('mints a ticket only for an authenticated admin', function () {
    $this->postJson($this->baseUrl('/admin/sso/builder-ticket'))
        ->assertUnauthorized();

    $response = $this->actingAs($this->superAdminUser())
        ->postJson($this->baseUrl('/admin/sso/builder-ticket'))
        ->assertOk()
        ->assertJsonPath('data.expires_in', 120);

    // The minted value is a 64-hex single-use ticket.
    expect($response->json('data.ticket'))->toMatch('/^[a-f0-9]{64}$/');
});

it('redeems a ticket into the sign-in envelope and a working token', function () {
    $admin = $this->superAdminUser();
    $issued = ticketService()->issue($admin, 1);

    $response = $this->postJson($this->baseUrl('/public/auth/sso/builder-ticket/redeem'), [
        'ticket' => $issued['ticket'],
    ]);

    $response->assertOk()
        ->assertJsonStructure(['data' => ['token', 'user', 'memberships', 'active_tenant', 'settings']])
        ->assertJsonPath('data.user.email', $admin->{UserSchema::EMAIL});

    // The minted token is a real session: it reaches an admin route.
    $token = $response->json('data.token');
    $this->withToken($token)
        ->getJson($this->baseUrl('/admin/account'))
        ->assertOk();
});

it('burns the ticket: a replayed redeem is rejected', function () {
    $issued = ticketService()->issue($this->superAdminUser(), 1);

    $this->postJson($this->baseUrl('/public/auth/sso/builder-ticket/redeem'), [
        'ticket' => $issued['ticket'],
    ])->assertOk();

    $this->postJson($this->baseUrl('/public/auth/sso/builder-ticket/redeem'), [
        'ticket' => $issued['ticket'],
    ])->assertStatus(401)
        ->assertJsonPath('code', 'auth.sso.ticket_invalid');
});

it('rejects a malformed ticket at validation', function () {
    $this->postJson($this->baseUrl('/public/auth/sso/builder-ticket/redeem'), [
        'ticket' => 'not-hex-at-all',
    ])->assertStatus(422);

    $this->postJson($this->baseUrl('/public/auth/sso/builder-ticket/redeem'), [])
        ->assertStatus(422);
});

it('refuses to redeem for a deactivated account', function () {
    $admin = $this->superAdminUser();
    $issued = ticketService()->issue($admin, 1);

    $admin->forceFill([UserSchema::IS_ACTIVE => false])->save();

    $this->postJson($this->baseUrl('/public/auth/sso/builder-ticket/redeem'), [
        'ticket' => $issued['ticket'],
    ])->assertStatus(401)
        ->assertJsonPath('code', 'auth.sso.ticket_invalid');
});
