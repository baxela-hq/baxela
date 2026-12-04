<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Core\Contracts\Gateways\Transfer\TransferRemapInterface;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Core\Support\Transfer\ModuleTransferRunner;
use Modules\Core\Support\Transfer\TransferGuardRegistry;
use Modules\Core\Support\Transfer\TransferImportSession;
use Modules\Tenant\Tests\Feature\HelperTrait;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

/**
 * Transfer under multi-tenancy (§6.10, rows 58/60): the import lock is
 * per destination store, and the raw-id shortcut is gated on source
 * tenant == destination tenant (ModuleTransferRunner::rawIdsAdmitted;
 * the consumer gate is `$options->identified || $options->allowRawIds`).
 */
it('scopes the import lock to the destination store (row 60)', function () {
    [$acme, $beta] = [$this->createTenant('acme'), $this->createTenant('beta')];
    $context = app(TenantContext::class);
    $session = new TransferImportSession(app(TransferGuardRegistry::class));

    // Acme's tax import holds a lock named for HER store…
    $heldName = '';
    $context->runForTenant((int) $acme->getKey(), function () use ($session, &$heldName): void {
        $session->run('tax', 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', true, function ($lockContext) use (&$heldName): void {
            $heldName = $lockContext->lockName;
        });
    });

    expect($heldName)->toBe('transfer:import:'.$acme->getKey().':tax')
        // …a merged installation-wide name was never created…
        ->and(DB::table('core_transfer_locks')->where('name', 'transfer:import:tax')->exists())->toBeFalse()
        // …and Beta acquires the SAME module concurrently — her own name.
        ->and((function () use ($session, $beta): bool {
            $acquired = false;

            app(TenantContext::class)->runForTenant((int) $beta->getKey(), function () use ($session, &$acquired): void {
                $session->run('tax', 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', true, function ($lockContext) use (&$acquired): void {
                    $acquired = str_starts_with($lockContext->lockName, 'transfer:import:'.app(TenantContext::class)->tenantId().':');
                });
            });

            return $acquired;
        })())->toBeTrue();
});

it('records and resolves remaps under the destination store namespace (row 58 remap half)', function () {
    $acme = $this->createTenant('acme');
    $beta = $this->createTenant('beta');
    $context = app(TenantContext::class);

    $context->runForTenant((int) $acme->getKey(), function (): void {
        app(TransferRemapInterface::class)
            ->record('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', 'catalog', 'product', 42, 9001);
    });

    // Acme's mapping resolves; Beta's identical source key does not —
    // the remap ledger is keyed by the destination store (§6.10).
    $resolved = $context->runForTenant((int) $acme->getKey(), fn () => app(TransferRemapInterface::class)
        ->resolve('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', 'catalog', 'product', 42));

    $foreign = $context->runForTenant((int) $beta->getKey(), fn () => app(TransferRemapInterface::class)
        ->resolve('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', 'catalog', 'product', 42));

    expect($resolved)->toBe(9001)
        ->and($foreign)->toBeNull();
});

it('admits raw ids only when the source tenant equals the destination (row 58 refusal half)', function () {
    // The runner's gate (§6.10): same installation + proven same tenant =
    // shortcut valid; legacy files (no stamp) and cross-store files are
    // remap imports. Cross-installation was never raw-admitted.
    expect(ModuleTransferRunner::rawIdsAdmitted(true, 'store-a', 'store-a'))->toBeTrue()
        ->and(ModuleTransferRunner::rawIdsAdmitted(true, 'store-a', 'store-b'))->toBeFalse()
        ->and(ModuleTransferRunner::rawIdsAdmitted(true, null, 'store-a'))->toBeFalse()
        ->and(ModuleTransferRunner::rawIdsAdmitted(false, 'store-a', 'store-a'))->toBeFalse();
});
