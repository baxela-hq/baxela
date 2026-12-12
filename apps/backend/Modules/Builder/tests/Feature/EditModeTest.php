<?php

use Illuminate\Contracts\Redis\Factory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Redis;
use Mockery\MockInterface;
use Modules\Auth\Models\Permission;
use Modules\Auth\Models\User;
use Modules\Auth\Schemas\GuardsEnum;
use Modules\Auth\Schemas\User\UserSchema;
use Modules\Builder\Exceptions\EditModeException;
use Modules\Builder\Support\EditMode\EditTicketService;
use Modules\Builder\Tests\Feature\HelperTrait;
use Tests\TestCase;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function () {
    TestCase::defaultLanguage();
});

function editModeTicketService(): EditTicketService
{
    return app(EditTicketService::class);
}

function editModeTicketKey(string $ticket): string
{
    return 'builder:edit:ticket:'.hash('sha256', $ticket);
}

function editModeSessionKey(string $token): string
{
    return 'builder:edit:session:'.hash('sha256', $token);
}

it('stores tickets and sessions hashed with their bound user and store', function () {
    $user = $this->superAdminUser();
    $service = editModeTicketService();

    $issued = $service->issue((int) $user->getKey(), 7);

    expect($issued['ticket'])->toHaveLength(64)
        ->and(Redis::connection()->exists('builder:edit:ticket:'.$issued['ticket']))->toBe(0)
        ->and(Redis::connection()->exists(editModeTicketKey($issued['ticket'])))->toBe(1)
        ->and(json_decode((string) Redis::connection()->get(editModeTicketKey($issued['ticket'])), true))
        ->toBe(['user_id' => $user->getKey(), 'tenant_id' => 7]);

    $session = $service->createSession((int) $user->getKey(), 7);

    expect($session['token'])->toHaveLength(64)
        ->and(Redis::connection()->exists(editModeSessionKey($session['token'])))->toBe(1)
        ->and($service->verify($session['token']))->toBe(['user_id' => $user->getKey(), 'tenant_id' => 7]);
});

it('consumes a ticket exactly once, atomically (replay-safe)', function () {
    $user = $this->superAdminUser();
    $service = editModeTicketService();
    $ticket = $service->issue((int) $user->getKey(), 1)['ticket'];

    expect($service->consume($ticket))->toBe(['user_id' => $user->getKey(), 'tenant_id' => 1])
        ->and(Redis::connection()->exists(editModeTicketKey($ticket)))->toBe(0)
        ->and($service->consume($ticket))->toBeNull()
        ->and($service->consume(str_repeat('a', 64)))->toBeNull();
});

it('expires tickets after the configured TTL', function () {
    config(['builder.edit_mode.ticket_ttl' => 1]);

    $ticket = editModeTicketService()->issue((int) $this->superAdminUser()->getKey(), 1)['ticket'];

    sleep(2);

    expect(editModeTicketService()->consume($ticket))->toBeNull();
});

it('fails closed when Redis is unavailable', function () {
    /** @var Factory&MockInterface $factory */
    $factory = Mockery::mock(Factory::class);
    $factory->shouldReceive('connection')->andThrow(new RuntimeException('redis down'));
    $this->app->instance(Factory::class, $factory);
    $service = new EditTicketService($factory);

    try {
        $service->issue(1, 1);
        $this->fail('issue() must fail closed');
    } catch (EditModeException $e) {
        expect($e->code)->toBe('builder.edit_mode.unavailable')
            ->and($e->httpStatus)->toBe(503);
    }

    try {
        $service->verify(str_repeat('b', 64));
        $this->fail('verify() must fail closed');
    } catch (EditModeException $e) {
        expect($e->code)->toBe('builder.edit_mode.unavailable');
    }
});

it('mints a ticket only for an authenticated builder admin with the derived permission', function () {
    $this->postJson($this->baseUrl('/admin/edit-mode/ticket'))->assertUnauthorized();

    $response = $this->actingAs($this->superAdminUser())
        ->postJson($this->baseUrl('/admin/edit-mode/ticket'))
        ->assertOk()
        ->assertJsonPath('data.expires_in', 120);

    expect($response->json('data.ticket'))->toMatch('/^[a-f0-9]{64}$/');

    $viewer = User::factory()->active()->create();
    $this->withDefaultStoreMembership($viewer);
    $this->actingAs($viewer);
    $this->postJson($this->baseUrl('/admin/edit-mode/ticket'))->assertForbidden();

    $viewer->givePermissionTo(Permission::query()->firstOrCreate([
        'name' => 'builder.admin.edit-mode.ticket.create',
        'guard_name' => GuardsEnum::WEB->value,
    ]));
    $this->postJson($this->baseUrl('/admin/edit-mode/ticket'))->assertOk();
});

it('redeems a ticket into a verifiable edit session', function () {
    $admin = $this->superAdminUser();
    $ticket = editModeTicketService()->issue((int) $admin->getKey(), 1)['ticket'];

    $token = $this->postJson($this->baseUrl('/public/edit-mode/redeem'), ['ticket' => $ticket])
        ->assertOk()
        ->assertJsonPath('data.max_age', 1800)
        ->json('data.edit_cookie');

    expect($token)->toMatch('/^[a-f0-9]{64}$/');

    $this->postJson($this->baseUrl('/public/edit-mode/verify'), ['token' => $token])
        ->assertOk()
        ->assertJsonPath('data.valid', true)
        ->assertJsonPath('data.user_id', $admin->getKey());
});

it('burns the ticket: a replayed redeem is rejected', function () {
    $ticket = editModeTicketService()->issue((int) $this->superAdminUser()->getKey(), 1)['ticket'];

    $this->postJson($this->baseUrl('/public/edit-mode/redeem'), ['ticket' => $ticket])->assertOk();

    $this->postJson($this->baseUrl('/public/edit-mode/redeem'), ['ticket' => $ticket])
        ->assertUnauthorized()
        ->assertJsonPath('code', 'builder.edit_mode.ticket_invalid');
});

it('rejects a ticket redeemed against the wrong tenant', function () {
    // Minted for tenant 999; this request resolves to the default
    // test tenant (1) — the ticket is burned and rejected alike.
    $ticket = editModeTicketService()->issue((int) $this->superAdminUser()->getKey(), 999)['ticket'];

    $this->postJson($this->baseUrl('/public/edit-mode/redeem'), ['ticket' => $ticket])
        ->assertUnauthorized()
        ->assertJsonPath('code', 'builder.edit_mode.ticket_invalid');
});

it('refuses to redeem for a deactivated account', function () {
    $admin = $this->superAdminUser();
    $ticket = editModeTicketService()->issue((int) $admin->getKey(), 1)['ticket'];

    $admin->forceFill([UserSchema::IS_ACTIVE => false])->save();

    $this->postJson($this->baseUrl('/public/edit-mode/redeem'), ['ticket' => $ticket])
        ->assertUnauthorized()
        ->assertJsonPath('code', 'builder.edit_mode.ticket_invalid');
});

it('answers verify false for unknown and wrong-tenant session tokens', function () {
    $this->postJson($this->baseUrl('/public/edit-mode/verify'), ['token' => str_repeat('a', 64)])
        ->assertOk()
        ->assertJsonPath('data.valid', false);

    $foreign = editModeTicketService()->createSession((int) $this->superAdminUser()->getKey(), 999)['token'];

    $this->postJson($this->baseUrl('/public/edit-mode/verify'), ['token' => $foreign])
        ->assertOk()
        ->assertJsonPath('data.valid', false);
});

it('rejects malformed ticket and token payloads at validation', function () {
    $this->postJson($this->baseUrl('/public/edit-mode/redeem'), ['ticket' => 'not-hex'])->assertStatus(422);
    $this->postJson($this->baseUrl('/public/edit-mode/redeem'), [])->assertStatus(422);
    $this->postJson($this->baseUrl('/public/edit-mode/verify'), ['token' => 'nope'])->assertStatus(422);
});
