<?php

namespace Modules\Builder\Actions\Admin\Revision;

use Modules\Auth\Models\User;
use Modules\Builder\Models\BuilderDocumentRevision;
use Modules\Builder\Schemas\BuilderDocumentRevision\BuilderDocumentRevisionSchema;

/**
 * Revision list for one document (Phase 4E), newest first, with
 * author display names resolved in one query.
 */
class ListRevisionsAction
{
    public function __construct(protected RevisionDocumentResolver $resolver) {}

    /**
     * @param  array{kind: string, page_id?: int|string|null, type?: string|null, theme?: string|null, region?: string|null, owner_id?: int|string|null, language?: string|null}  $params
     * @return array{document_id: int|null, revisions: list<array{id: int, revision: int, author_id: int|null, author_name: string|null, created_at: string|null}>}
     */
    public function handle(array $params): array
    {
        $document = $this->resolver->documentFor($params);

        if ($document === null) {
            return ['document_id' => null, 'revisions' => []];
        }

        $revisions = BuilderDocumentRevision::query()
            ->where(BuilderDocumentRevisionSchema::DOCUMENT_ID, $document->getKey())
            ->orderByDesc(BuilderDocumentRevisionSchema::REVISION)
            ->get();

        // Users carry no display name column — email is the label.
        $authorNames = User::query()
            ->whereIn('id', $revisions->pluck(BuilderDocumentRevisionSchema::AUTHOR_ID)->filter()->unique()->all())
            ->get()
            ->mapWithKeys(fn (User $user): array => [(int) $user->getKey() => $user->email])
            ->all();

        return [
            'document_id' => (int) $document->getKey(),
            'revisions' => $revisions
                ->map(fn (BuilderDocumentRevision $revision): array => [
                    'id' => (int) $revision->getKey(),
                    'revision' => (int) $revision->revision,
                    'author_id' => $revision->author_id !== null ? (int) $revision->author_id : null,
                    'author_name' => $revision->author_id !== null
                        ? ($authorNames[(int) $revision->author_id] ?? null)
                        : null,
                    'created_at' => $revision->created_at?->toIso8601String(),
                ])
                ->values()
                ->all(),
        ];
    }
}
