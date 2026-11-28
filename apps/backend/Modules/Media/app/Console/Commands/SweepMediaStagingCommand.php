<?php

namespace Modules\Media\Console\Commands;

use Illuminate\Console\Command;
use Modules\Core\Support\Tenancy\CentralOperations;
use Modules\Media\Actions\Maintenance\CleanupMediaWorkItemAction;
use Modules\Media\Operations\DiscoverMediaMaintenanceOperation;
use Throwable;

/**
 * Media maintenance sweep (multi-tenancy §6.7.2 `discovery+fan-out`):
 * stage 1 is a registered read-only central discovery; stage 2 executes
 * every hint under its own tenant, where the record is reloaded and
 * revalidated before any filesystem cleanup. This is cleanup only — it is
 * never the publication/deletion fencing authority (§6.4).
 */
final class SweepMediaStagingCommand extends Command
{
    protected $signature = 'media:outbox:sweep
        {--reason= : Reason recorded for the central discovery operation}
        {--grace= : Staging grace window in hours (default 24)}
        {--dry : List candidates without deleting}';

    protected $description = 'Sweep aged media staging, expired leases, intents and retired trash safely';

    public function handle(
        CentralOperations $central,
        CleanupMediaWorkItemAction $cleanup,
    ): int {
        $reason = trim((string) ($this->option('reason') ?? ''));
        $reason = $reason !== '' ? $reason : 'media maintenance discovery+fan-out sweep';
        $graceHours = max(1, (int) ($this->option('grace') ?? 24));
        $dry = (bool) $this->option('dry');

        /** @var list<array{tenant_id: int, id: int, kind: string}> $items */
        $items = $central->run(
            new DiscoverMediaMaintenanceOperation(limit: 200, graceHours: $graceHours),
            $reason,
        );

        $changed = 0;
        $failures = 0;

        foreach ($items as $item) {
            try {
                $outcome = $cleanup->handle($item, $graceHours, $dry);

                if ($dry) {
                    $this->line(sprintf(
                        'would clean: tenant=%d kind=%s id=%d (%s)',
                        (int) $item['tenant_id'],
                        (string) $item['kind'],
                        (int) $item['id'],
                        $outcome,
                    ));
                } elseif ($outcome !== 'stale' && $outcome !== 'deferred') {
                    $changed++;
                }
            } catch (Throwable $e) {
                // One tenant's cleanup failure never blocks the others.
                $failures++;
                report($e);
            }
        }

        $this->info(sprintf(
            'Media maintenance: %d item(s) changed, %d skipped/failed; grace %dh.',
            $changed,
            $failures,
            $graceHours,
        ));

        return $failures === 0 ? self::SUCCESS : self::FAILURE;
    }
}
