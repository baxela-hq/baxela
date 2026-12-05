<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Content\Models\Page;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwner;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;

/**
 * Deletes a page and every language's layout under the lock order
 * (plan §5.2): page row first, then the reference-change media locks,
 * then the layouts and the page.
 */
class DeletePageAction
{
    public function __construct(
        private readonly LayoutGatewayInterface $layouts,
        private readonly MediaGatewayInterface $media,
    ) {}

    public function handle(string $id): bool
    {
        return DB::transaction(function () use ($id): bool {
            $record = Page::query()->lockForUpdate()->findOrFail($id);
            $owner = LayoutOwner::page((int) $record->getKey());

            $oldRefs = $this->layouts->mediaReferences($owner);

            return MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                [],
                function () use ($record, $owner): bool {
                    $this->layouts->deleteAll($owner);

                    return (bool) $record->delete();
                }
            );
        });
    }
}
