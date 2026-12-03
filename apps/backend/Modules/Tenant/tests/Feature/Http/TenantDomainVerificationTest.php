<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\Tenant\Contracts\DomainVerificationTransport;
use Modules\Tenant\Models\TenantDomain;
use Modules\Tenant\Schemas\TenantDomain\TenantDomainSchema;
use Modules\Tenant\Support\DomainVerificationFetcher;
use Modules\Tenant\Support\PublicIpResolver;
use Modules\Tenant\Tests\Feature\HelperTrait;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

beforeEach(function () {
    $this->actingAs($this->superAdminUser(), 'sanctum');

    // The verification fetch never leaves the process in tests: the resolver
    // returns one public IP and the transport records the pin.
    $this->app->instance(PublicIpResolver::class, new class extends PublicIpResolver
    {
        public function resolve(string $host): array
        {
            return ['93.184.216.34'];
        }
    });

    $this->transport = new class implements DomainVerificationTransport
    {
        public ?string $token = null;

        /** @var list<array{url: string, domain: string, ip: string, port: int}> */
        public array $calls = [];

        public function fetch(string $url, string $domain, string $ip, int $port): ?string
        {
            $this->calls[] = compact('url', 'domain', 'ip', 'port');

            return $this->token;
        }
    };

    $this->app->instance(DomainVerificationTransport::class, $this->transport);
});

it('issues a challenge and verifies a pending domain against the published token', function () {
    $fixture = $this->pendingDomain('acme', 'shop-acme.test');
    $tenantId = $fixture['tenant']->getKey();
    $domainId = $fixture['domain']->getKey();

    $challenge = $this->postJson(
        $this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/challenge'),
    )
        ->assertOk()
        ->assertJsonPath('data.domain', 'shop-acme.test')
        ->assertJsonPath('data.method', 'https')
        ->assertJsonPath('data.challenge_url', 'https://shop-acme.test/.well-known/baxela-verification.txt');

    $token = (string) $challenge->json('data.token');

    expect($token)->toHaveLength(64);

    $pending = TenantDomain::query()->findOrFail($domainId);

    expect($pending->{TenantDomainSchema::VERIFICATION_TOKEN_HASH})->toBe(hash('sha256', $token))
        ->and($pending->{TenantDomainSchema::VERIFICATION_EXPIRES_AT})->not->toBeNull()
        ->and($pending->{TenantDomainSchema::STATUS})->toBe(TenantDomainSchema::STATUS_PENDING);

    // The published file returns the token; the verify call confirms it.
    $this->transport->token = $token;

    $this->postJson($this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/verify'))
        ->assertOk()
        ->assertJsonPath('data.status', 'verified');

    $verified = TenantDomain::query()->findOrFail($domainId);

    expect($verified->{TenantDomainSchema::STATUS})->toBe(TenantDomainSchema::STATUS_VERIFIED)
        ->and($verified->{TenantDomainSchema::VERIFIED_AT})->not->toBeNull()
        ->and($verified->{TenantDomainSchema::VERIFICATION_TOKEN_HASH})->toBeNull()
        ->and($verified->{TenantDomainSchema::VERIFICATION_EXPIRES_AT})->toBeNull();

    // The fetch was HTTPS and pinned to the validated IP.
    /** @var object{token: ?string, calls: list<array{url: string, domain: string, ip: string, port: int}>} $transport */
    $transport = $this->transport;

    expect($transport->calls)->toHaveCount(1)
        ->and($transport->calls[0]['url'])->toBe('https://shop-acme.test/.well-known/baxela-verification.txt')
        ->and($transport->calls[0]['ip'])->toBe('93.184.216.34')
        ->and($transport->calls[0]['port'])->toBe(443);
});

it('rejects an expired challenge and leaves the domain pending (row 74)', function () {
    $fixture = $this->pendingDomain('acme', 'shop-expired.test');
    $tenantId = $fixture['tenant']->getKey();
    $domainId = $fixture['domain']->getKey();

    $this->postJson($this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/challenge'))
        ->assertOk();

    TenantDomain::query()->whereKey($domainId)->update([
        TenantDomainSchema::VERIFICATION_EXPIRES_AT => now()->subMinute(),
    ]);

    $this->transport->token = 'irrelevant';

    $this->postJson($this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/verify'))
        ->assertStatus(400)
        ->assertJsonPath('code', 'tenant.domain.verification_expired');

    expect(TenantDomain::query()->findOrFail($domainId)->{TenantDomainSchema::STATUS})
        ->toBe(TenantDomainSchema::STATUS_PENDING)
        ->and($this->transport->calls)->toBe([]);
});

it('rejects a wrong published token and leaves the domain pending', function () {
    $fixture = $this->pendingDomain('acme', 'shop-wrong.test');
    $tenantId = $fixture['tenant']->getKey();
    $domainId = $fixture['domain']->getKey();

    $this->postJson($this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/challenge'))
        ->assertOk();

    $this->transport->token = 'not-the-token';

    $this->postJson($this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/verify'))
        ->assertStatus(400)
        ->assertJsonPath('code', 'tenant.domain.verification_failed');

    expect(TenantDomain::query()->findOrFail($domainId)->{TenantDomainSchema::STATUS})
        ->toBe(TenantDomainSchema::STATUS_PENDING);
});

it('refuses to re-challenge a verified domain', function () {
    $fallback = $this->pendingDomain('acme', 'shop-verified.test');
    $tenantId = $fallback['tenant']->getKey();
    $domainId = $fallback['domain']->getKey();

    $this->postJson($this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/challenge'))->assertOk();
    $this->transport->token = 'irrelevant';

    TenantDomain::query()->whereKey($domainId)->update([
        TenantDomainSchema::STATUS => TenantDomainSchema::STATUS_VERIFIED,
        TenantDomainSchema::VERIFIED_AT => now(),
    ]);

    $this->postJson($this->baseUrl('/admin/tenants/'.$tenantId.'/domains/'.$domainId.'/challenge'))
        ->assertStatus(409)
        ->assertJsonPath('code', 'tenant.domain.verification_failed');
});

it('validates and pins every verification address (row 90)', function () {
    $resolver = new PublicIpResolver;

    expect($resolver->normalize('127.0.0.1'))->toBeNull()
        ->and($resolver->normalize('10.1.2.3'))->toBeNull()
        ->and($resolver->normalize('169.254.1.1'))->toBeNull()
        ->and($resolver->normalize('::1'))->toBeNull()
        ->and($resolver->normalize('::ffff:10.0.0.1'))->toBeNull()
        ->and($resolver->normalize('8.8.8.8'))->toBe('8.8.8.8');

    $pinned = new class extends PublicIpResolver
    {
        public function resolve(string $host): array
        {
            return ['93.184.216.34'];
        }
    };

    $transport = new class implements DomainVerificationTransport
    {
        /** @var list<array{url: string, domain: string, ip: string, port: int}> */
        public array $calls = [];

        public function fetch(string $url, string $domain, string $ip, int $port): string
        {
            $this->calls[] = compact('url', 'domain', 'ip', 'port');

            return 'token';
        }
    };

    $fetcher = new DomainVerificationFetcher($pinned, $transport);

    expect($fetcher->fetchToken('shop-acme.test'))->toBe('token')
        ->and($transport->calls)->toBe([[
            'url' => 'https://shop-acme.test/.well-known/baxela-verification.txt',
            'domain' => 'shop-acme.test',
            'ip' => '93.184.216.34',
            'port' => 443,
        ]]);
});
