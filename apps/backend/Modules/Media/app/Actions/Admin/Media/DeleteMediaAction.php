<?php

namespace Modules\Media\Actions\Admin\Media;

use Modules\Core\Contracts\Events\Media\MediaDeletedEvent;
use Modules\Core\Utils\Auth;
use Modules\Media\Models\Media;
use Modules\Media\Schemas\Media\MediaSchema;
use Modules\Media\Support\MediaDeletionCoordinator;
use Throwable;

class DeleteMediaAction extends AbstractMediaAction
{
    public function __construct(
        Media $model,
        private readonly MediaDeletionCoordinator $coordinator,
    ) {
        parent::__construct($model);
    }

    /**
     * Deletion is a durable intent, not an inline unlink (§6.4): the exact
     * generation is retired and the intent commits before any filesystem
     * work. The coordinator holds the lease row across the rename into the
     * private trash disk, so generation/variant workers are fenced out.
     */
    public function handle(string $id): bool
    {
        $record = $this->model->query()
            ->where(MediaSchema::USER_ID, Auth::id())
            ->findOrFail($id);

        try {
            $deleted = $this->coordinator->requestDeletion((int) $record->getKey());

            if ($deleted) {
                event(MediaDeletedEvent::fill($record->toArray()));
            }

            return $deleted;
        } catch (Throwable $t) {
            report($t);

            return false;
        }
    }
}
