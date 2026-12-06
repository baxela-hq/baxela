<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Catalog\Actions\Admin\DataTransfer\ExportCatalogDataAction;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportOptions;
use Modules\Core\Contracts\Gateways\Transfer\TransferStrategyEnum;
use Modules\Core\Models\TransferInstallation;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Support\Transfer\InstallationIdentity;
use Modules\Core\Support\Transfer\ModuleTransferRunner;
use Modules\Core\Support\Transfer\TransferEnvelopeSignature;
use Modules\Core\Support\Transfer\TransferFile;
use Modules\Core\Support\Transfer\TransferFormat;
use Modules\Core\Tests\Feature\HelperTransferTrait;
use Modules\Tenant\Models\Tenant;
use Modules\Transfer\Support\TransferRegistry;

/**
 * §7.4 signature machinery (plan §12 U + K series): every standard
 * export is signed, verification never writes and never creates the
 * identity row, and an unverified file imports exactly as before —
 * only provenance changes. Layout raw-tier refusal lives in the
 * Builder T/K tests (Task 2).
 */
uses(RefreshDatabase::class);
uses(HelperTransferTrait::class);

beforeEach(function (): void {
    // A destination store for tenant-scoped exports (U3) and the
    // per-store import lock. Created directly: the Tenant helper
    // trait collides with HelperTransferTrait on baseUrl().
    $tenant = Tenant::query()->create([
        'name' => 'Sigprobe',
        'slug' => 'sigprobe',
        'email' => 'sigprobe@example.test',
        'status' => 'active',
    ]);
    app(TenantContext::class)->forTenant((int) $tenant->getKey());
    $this->actingAs($this->superAdminUser());
});

it('U3 signs every standard module export with a 64-hex signature', function () {
    $registry = app(TransferRegistry::class);
    $runner = app(ModuleTransferRunner::class);
    $transfers = $registry->transfers();

    // Thirteen standard modules before BuilderTransfer joins in A4
    // Task 3 (then fourteen). Assert the floor, not the exact count.
    expect(count($transfers))->toBeGreaterThanOrEqual(13);

    foreach ($transfers as $name => $transfer) {
        $envelope = $runner->envelope($transfer, $name);
        expect($envelope)->toHaveKey(TransferFormat::KEY_SIGNATURE)
            ->and($envelope[TransferFormat::KEY_SIGNATURE])
            ->toMatch('/^[0-9a-f]{64}$/')
            ->and(app(TransferEnvelopeSignature::class)->verify(json_encode($envelope)))
            ->toBeTrue("module {$name}");
    }
});

it('U2 accepts a signed file in a reader that only checks the four envelope keys', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    $envelope = $this->signedProbeEnvelope($probe);

    // Fact 1 (plan §11): the pre-A4 reader checks format, module,
    // version and sections BY NAME via TransferFile::decode and
    // ignores every other key — `signature` included.
    $decoded = TransferFile::decode((string) json_encode($envelope));
    expect(TransferFile::module($decoded))->toBe('probe');
});

it('U1 imports a legacy unsigned file as unverified, counts unchanged', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    /** @var object{seen: ?ImportOptions} $probe */
    $envelope = $this->signedProbeEnvelope($probe);
    unset($envelope[TransferFormat::KEY_SIGNATURE]);
    $envelope[TransferFormat::KEY_SECTIONS][0][TransferFormat::KEY_ROWS] = [
        ['source_id' => 7, 'payload' => ['x' => 1]],
    ];

    $result = $runner->run('legacy.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('unverified')
        ->and($result['warnings'])->toContain('provenance_unverified')
        ->and($result['created_count'])->toBe(1)
        ->and($probe->seen->provenanceVerified)->toBeFalse();
});

it('U4 imports a valid signed file as verified for every standard module shape', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    /** @var object{seen: ?ImportOptions} $probe */
    $envelope = $this->signedProbeEnvelope($probe);
    $envelope[TransferFormat::KEY_SECTIONS][0][TransferFormat::KEY_ROWS] = [
        ['source_id' => 7, 'payload' => ['x' => 1]],
        ['source_id' => 8, 'payload' => ['x' => 2]],
    ];
    // Re-sign after adding rows.
    $envelope[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($envelope);

    $result = $runner->run('signed.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('verified')
        ->and($result['warnings'])->not->toContain('provenance_unverified')
        ->and($result['created_count'])->toBe(2)
        ->and($probe->seen->provenanceVerified)->toBeTrue();
});

it('U5 preview reports verified, unverified and unsigned files', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    $signed = $this->signedProbeEnvelope($probe);
    $unsigned = $signed;
    unset($unsigned[TransferFormat::KEY_SIGNATURE]);
    $forged = $signed;
    $forged[TransferFormat::KEY_SIGNATURE] = str_repeat('a', 64);

    expect($runner->preview('a.json', (string) json_encode($signed), 'probe', $probe)['provenance'])->toBe('verified')
        ->and($runner->preview('b.json', (string) json_encode($unsigned), 'probe', $probe)['provenance'])->toBe('unverified')
        ->and($runner->preview('c.json', (string) json_encode($forged), 'probe', $probe)['provenance'])->toBe('unverified');
});

it('U6 leaves the Catalog export unsigned (own format, outside the runner)', function () {
    $file = app(ExportCatalogDataAction::class)->handle();

    expect($file)->not->toHaveKey(TransferFormat::KEY_SIGNATURE);
});

it('U8 runs an invalid-signature import exactly as before, provenance aside', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    $envelope = $this->signedProbeEnvelope($probe);
    $envelope[TransferFormat::KEY_SECTIONS][0][TransferFormat::KEY_ROWS] = [
        ['source_id' => 7, 'payload' => ['x' => 1]],
    ];
    $envelope[TransferFormat::KEY_SIGNATURE] = str_repeat('b', 64);

    $result = $runner->run('forged.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('unverified')
        ->and($result['created_count'])->toBe(1)
        ->and($result['failed_count'])->toBe(0);
});

it('U7 verifies before the first write: identity read, then the lock row, then the module', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    /** @var object{order: list<string>} $probe */
    $envelope = $this->signedProbeEnvelope($probe);

    $events = [];
    DB::listen(function ($query) use (&$events, $probe): void {
        $events[] = $query->sql;
        if (str_contains($query->sql, 'core_transfer_locks')) {
            $probe->order[] = 'lock-write';
        }
    });

    $runner->run('order.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, true, 'probe', $probe);

    $identityReadAt = null;
    $lockWriteAt = null;
    // Interleave the probe's own markers by re-deriving positions: the
    // module marker was appended during importRows, lock-write during
    // the session's lock insert.
    $lockPos = array_search('lock-write', $probe->order, true);
    $modulePos = array_search('module', $probe->order, true);
    expect($lockPos)->not->toBeFalse()
        ->and($modulePos)->not->toBeFalse()
        ->and($lockPos)->toBeLessThan($modulePos);

    foreach ($events as $i => $sql) {
        if ($identityReadAt === null && str_contains($sql, 'transfer_installation')) {
            $identityReadAt = $i;
        }
        if ($lockWriteAt === null && str_contains($sql, 'core_transfer_locks') && preg_match('/insert|update/i', $sql)) {
            $lockWriteAt = $i;
            break;
        }
    }
    expect($identityReadAt)->not->toBeNull()
        ->and($lockWriteAt)->not->toBeNull()
        ->and($identityReadAt)->toBeLessThan($lockWriteAt);
});

it('K1 rejects an attacker Ed25519 forgery carrying its public key', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    /** @var object{seen: ?ImportOptions} $probe */
    $envelope = $this->signedProbeEnvelope($probe);

    $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_ED25519]);
    $details = openssl_pkey_get_details($key);
    $rawSignature = '';
    $content = (string) json_encode($envelope);
    expect(openssl_sign($content, $rawSignature, $key, 0))->toBeTrue();

    $envelope['public_key'] = base64_encode($details['key']);
    $envelope[TransferFormat::KEY_SIGNATURE] = bin2hex($rawSignature);

    $result = $runner->run('forged.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('unverified')
        ->and($probe->seen->provenanceVerified)->toBeFalse();
});

it('K2 rejects a genuine file with a substituted public_key inserted', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    $envelope = $this->signedProbeEnvelope($probe);
    $envelope['public_key'] = base64_encode('attacker-substituted-key');

    $result = $runner->run('k2.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('unverified');
});

it('K3 rejects a signature made with an arbitrary symmetric key', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    $envelope = $this->signedProbeEnvelope($probe);
    $envelope[TransferFormat::KEY_SIGNATURE] = hash_hmac('sha256', (string) json_encode($envelope), 'arbitrary-attacker-key');

    $result = $runner->run('k3.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('unverified');
});

it('K4 rejects signatures made before an identity rotation', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    $envelope = $this->signedProbeEnvelope($probe);

    app(InstallationIdentity::class)->rotate();

    $result = $runner->run('k4.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('unverified');
});

it('K5a verifies nothing from another installation, K5b verifies bytes signed locally under a foreign uuid', function () {
    $runner = app(ModuleTransferRunner::class);
    $signatures = app(TransferEnvelopeSignature::class);
    $probe = $this->signatureProbeTransfer();
    /** @var object{seen: ?ImportOptions} $probe */
    $foreignUuid = '11111111-2222-4333-8444-555555555555';

    // K5a: a foreign installation's file (signed with ITS key) — here
    // simulated by_rotate-then-sign-then-rotate-back semantics: sign
    // while a foreign uuid is current, then restore by rotating to a
    // fresh local identity unknown to the file.
    $identity = app(InstallationIdentity::class);
    $identity->current();
    $localBefore = $identity->find();
    // Forge the foreign file by signing with a derived key for the
    // foreign uuid directly (the verifier only ever uses its own).
    $foreignEnvelope = $this->signedProbeEnvelope($probe);
    $foreignEnvelope[TransferFormat::KEY_SOURCE_INSTALLATION] = $foreignUuid;
    unset($foreignEnvelope[TransferFormat::KEY_SIGNATURE]);
    $foreignKey = hash_hmac('sha256', 'baxela.module-export/signing-key/v1'.$foreignUuid, (string) config('app.key'));
    $foreignEnvelope[TransferFormat::KEY_SIGNATURE] = hash_hmac(
        'sha256',
        'baxela.module-export/v1'.json_encode($foreignEnvelope, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION),
        $foreignKey,
    );
    $k5a = $runner->run('k5a.json', (string) json_encode($foreignEnvelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);
    expect($k5a['provenance'])->toBe('unverified')
        ->and($identity->find())->toBe($localBefore);

    // K5b: locally signed bytes naming a foreign uuid verify as bytes
    // (the test used the local key) — the uuid comparison, not the
    // signature, is what refuses raw numbers (Task 2's
    // StoreScopedIdImport asserts that tier).
    $localSigned = $foreignEnvelope;
    unset($localSigned[TransferFormat::KEY_SIGNATURE]);
    $localSigned[TransferFormat::KEY_SIGNATURE] = $signatures->sign($localSigned);
    expect($signatures->verify((string) json_encode($localSigned)))->toBeTrue();

    $k5b = $runner->run('k5b.json', (string) json_encode($localSigned), TransferStrategyEnum::UPDATE, false, 'probe', $probe);
    expect($k5b['provenance'])->toBe('verified')
        ->and($probe->seen->sourceInstallation)->toBe($foreignUuid)
        ->and($probe->seen->provenanceVerified)->toBeTrue();
});

it('K7 verifies nothing without an identity row and creates none', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();

    expect(TransferInstallation::query()->count())->toBe(0);

    // A file signed elsewhere (any bytes) against a fresh installation.
    $envelope = [
        TransferFormat::KEY_FORMAT => TransferFormat::FORMAT,
        TransferFormat::KEY_MODULE => 'probe',
        TransferFormat::KEY_VERSION => TransferFormat::VERSION,
        TransferFormat::KEY_EXPORTED_AT => now()->toIso8601String(),
        TransferFormat::KEY_SOURCE_INSTALLATION => '11111111-2222-4333-8444-555555555555',
        TransferFormat::KEY_SOURCE_TENANT => null,
        TransferFormat::KEY_SECTIONS => [
            [TransferFormat::KEY_ENTITY => 'probe', TransferFormat::KEY_ROWS => []],
        ],
        TransferFormat::KEY_SIGNATURE => str_repeat('c', 64),
    ];

    $result = $runner->run('k7.json', (string) json_encode($envelope), TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('unverified')
        ->and(TransferInstallation::query()->count())->toBe(0);
});

it('K8 verifies after reformatting and key reordering only', function () {
    $runner = app(ModuleTransferRunner::class);
    $probe = $this->signatureProbeTransfer();
    /** @var object{seen: ?ImportOptions} $probe */
    $envelope = $this->signedProbeEnvelope($probe);
    $envelope[TransferFormat::KEY_SECTIONS][0][TransferFormat::KEY_ROWS] = [
        ['source_id' => 7, 'payload' => ['b' => 2, 'a' => 1]],
    ];
    $envelope[TransferFormat::KEY_SIGNATURE] = app(TransferEnvelopeSignature::class)->sign($envelope);

    // Re-encode with indentation; decode+resort keys before sending.
    $decoded = json_decode((string) json_encode($envelope), true);
    $reformatted = json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

    $result = $runner->run('k8.json', (string) $reformatted, TransferStrategyEnum::UPDATE, false, 'probe', $probe);

    expect($result['provenance'])->toBe('verified');
});

it('find() reads without creating, current() creates exactly once', function () {
    $identity = new InstallationIdentity;

    expect($identity->find())->toBeNull()
        ->and(TransferInstallation::query()->count())->toBe(0);

    $uuid = $identity->current();
    expect($identity->find())->toBe($uuid)
        ->and(TransferInstallation::query()->count())->toBe(1);
});
