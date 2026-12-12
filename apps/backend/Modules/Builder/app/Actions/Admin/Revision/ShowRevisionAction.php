<?php

namespace Modules\Builder\Actions\Admin\Revision;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Modules\Auth\Models\User;
use Modules\Builder\Models\BuilderDocumentRevision;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;

/**
 * One revision snapshot for the History preview (Phase 4E): the
 * stored document JSON, ready to render read-only.
 */
class ShowRevisionAction
{
    /**
     * @return array{id: int, revision: int, layout: mixed, author_id: int|null, author_name: string|null, created_at: string|null}
     */
    public function handle(int $id): array
    {
        $revision = BuilderDocumentRevision::query()->find($id);

        if ($revision === null) {
            throw new ModelNotFoundException('Revision not found.');
        }

        $authorName = null;
        if ($revision->author_id !== null) {
            // Users carry no display name column — email is the label.
            $author = User::query()->find($revision->author_id);
            $authorName = $author?->email;
        }

        return [
            'id' => (int) $revision->getKey(),
            'revision' => (int) $revision->revision,
            'layout' => LayoutDocument::fromJson((string) $revision->blocks)->root,
            'author_id' => $revision->author_id !== null ? (int) $revision->author_id : null,
            'author_name' => $authorName,
            'created_at' => $revision->created_at?->toIso8601String(),
        ];
    }
}
