<?php

namespace Modules\Media\Console\Commands;

use Illuminate\Console\Command;
use Modules\Core\Support\Tenancy\CentralOperations;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Media\Operations\DiscoverPendingMediaOutboxOperation;
use Modules\Media\Support\MediaPublicationProcessor;
use Throwable;

/**
 * The media outbox worker (§6.7.2 `central` bootstrap mode): stage 1 is a
 * registered, read-only cross-store discovery; stage 2 runs each entry
 * under its own tenant through the fenced publication protocol.
 */
final class ProcessMediaOutboxCommand extends Command
{
    protected $signature = 'media:outbox:process {--limit= : Maximum entries per run}';

    protected $description = 'Publish staged media files through the fenced outbox protocol';

    public function handle(
        CentralOperations $central,
        TenantContext $context,
        MediaPublicationProcessor $processor,
    ): int {
        $limit = $this->option('limit') !== null ? max(1, (int) $this->option('limit')) : 50;

        /** @var list<array{tenant_id: int, id: int, kind: string}> $items */
        $items = $central->run(
            new DiscoverPendingMediaOutboxOperation($limit),
            'media outbox publication discovery',
        );

        $completed = 0;
        $deferred = 0;

        foreach ($items as $item) {
            try {
                $published = $context->runForTenant((int) $item['tenant_id'], fn (): bool => $processor->processEntry(
                    (int) $item['id'],
                ));

                $published ? $completed++ : $deferred++;
            } catch (Throwable $e) {
                $deferred++;
                report($e);
            }
        }

        if ($items !== []) {
            $this->info(sprintf('Media outbox: %d published, %d deferred.', $completed, $deferred));
        }

        return $deferred === 0 ? self::SUCCESS : self::FAILURE;
    }
}
