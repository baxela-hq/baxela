<?php

use Modules\Core\Actions\Tenancy\AuditTenancyAction;
use Modules\Core\Console\Commands\TenancyAuditCommand;
use Modules\Core\Operations\AuditTenancyOperation;
use Modules\Core\Support\Tenancy\CentralOperationRegistry;
use Modules\Tenant\Tests\Fixtures\AppCodeScanner;

/*
 * §6.7.2: every module console command declares ONE run mode, and the
 * mode matches what the command actually does — an undeclared or
 * misdeclared command fails the build (multi-tenancy §8 Phase 5, row 66).
 *
 * Modes:
 *  - platform: touches installation-level tables only — must NOT enter
 *    central mode or reference the tenant machinery;
 *  - central: runs a registered CentralOperations operation;
 *  - bootstrap / tenant-fan-out / discovery+fan-out: resolve or iterate
 *    stores through the tenant machinery (TenantGatewayInterface /
 *    TenantContext / runForTenant).
 */

it('declares the full §6.7.2 run-mode table', function () {
    $modes = config('core.tenancy.command_modes', []);

    // The table is keyed by mode, each mode a list of command signatures.
    expect(array_keys($modes))->toBe([
        'platform', 'central', 'tenant-fan-out', 'bootstrap', 'discovery+fan-out',
    ]);

    foreach ($modes as $commands) {
        expect($commands)->each->toBeString();
    }

    // The audit command stays central, through its registered operation.
    $audit = AppCodeScanner::code('Modules/Core/app/Console/Commands/TenancyAuditCommand.php');

    expect($audit)->toContain('CentralOperations')
        ->toContain('AuditTenancyOperation')
        ->toContain('->run(');
    expect(str_contains($audit, '$audit->run('))->toBeFalse();
});

it('declares a run mode for EVERY module console command (row 66)', function () {
    $modes = config('core.tenancy.command_modes', []);

    $declared = [];
    foreach ($modes as $mode => $commands) {
        foreach ((array) $commands as $command) {
            expect($declared)->not->toContain($command);

            $declared[] = $command;
        }
    }

    $moduleCommands = [];
    $files = [];

    foreach (AppCodeScanner::files() as $file) {
        if (! str_contains($file, '/Console/Commands/')) {
            continue;
        }

        $code = AppCodeScanner::code($file);
        $signature = [];
        $command = preg_match('/protected \$signature\s*=\s*[\'"]([^\'"\s]+)/', $code, $signature) === 1
            ? (string) $signature[1]
            : null;

        if ($command === null) {
            continue;
        }

        $moduleCommands[] = $command;
        $files[$command] = $code;
    }

    // EVERY module command is declared exactly once — an undeclared
    // command fails here (row 66).
    sort($moduleCommands);
    $sorted = $declared;
    sort($sorted);

    expect($sorted)->toBe($moduleCommands);

    // The declared mode matches what the command actually does.
    foreach ($moduleCommands as $command) {
        $code = $files[$command];

        $mode = null;
        foreach ($modes as $name => $commands) {
            if (in_array($command, (array) $commands, true)) {
                $mode = $name;

                break;
            }
        }

        $runsCentral = str_contains($code, 'CentralOperations') && str_contains($code, '->run(');
        // Non-platform commands may resolve/iterate stores in-file OR
        // delegate to an action whose per-tenant execution is proven by
        // that action's tests (e.g. media:outbox:sweep → CleanupMedia
        // WorkItemAction::runForTenant). The sanctioned entry for the
        // central read is still required to be CentralOperations.
        $referencesCentral = str_contains($code, 'CentralOperations');
        $usesTenantMachinery = str_contains($code, 'TenantGatewayInterface')
            || str_contains($code, 'TenantContext')
            || str_contains($code, 'runForTenant')
            || str_contains($code, 'RunsPerTenant');

        if ($mode === 'central') {
            expect($runsCentral)->toBeTrue("{$command} declares central but never runs a registry operation");
        } elseif ($mode === 'platform') {
            expect($referencesCentral)->toBeFalse("{$command} declares platform but references central mode")
                ->and($usesTenantMachinery)->toBeFalse("{$command} declares platform but resolves or iterates stores");
        } else {
            // bootstrap / tenant-fan-out / discovery+fan-out: the command
            // enters central for its read, or resolves/iterates stores
            // (in-file or through its delegated stage-2 action).
            expect($referencesCentral || $usesTenantMachinery)
                ->toBeTrue("{$command} declares {$mode} without any store resolution path");
        }
    }
});

it('registers the audit operation with the command as its only caller', function () {
    $definition = app(CentralOperationRegistry::class)
        ->definition(AuditTenancyOperation::class);

    expect(app(AuditTenancyOperation::class)->id())->toBe('core.tenancy.audit')
        ->and($definition['handler'])->toBe([AuditTenancyAction::class, 'execute'])
        ->and($definition['callers'])->toBe([TenancyAuditCommand::class])
        ->and($definition['jobs'])->toBe([]);
});
