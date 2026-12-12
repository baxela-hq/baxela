<?php

namespace Modules\Builder\Actions\Admin\Revision;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderDocument;
use Modules\Builder\Models\BuilderDocumentRevision;
use Modules\Builder\Models\BuilderPageType;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Models\BuilderThemeLayout;
use Modules\Builder\Schemas\BuilderDocument\BuilderDocumentSchema;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwnerKind;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;

/**
 * Restore = validated save-as-new-revision through the normal path
 * (Phase 4E): the snapshot is saved via the layout gateway under the
 * owner row lock, so revision checks, validation and a fresh
 * snapshot all apply — never a raw overwrite.
 */
class RestoreRevisionAction
{
    public function __construct(
        protected LayoutGatewayInterface $layouts,
        protected LayoutMediaReferences $mediaReferences,
        protected MediaGatewayInterface $media,
        protected ContentGatewayInterface $content,
    ) {}

    /** @return array{revision: int} */
    public function handle(int $revisionId): array
    {
        $revision = BuilderDocumentRevision::query()->find($revisionId);

        if ($revision === null) {
            throw new ModelNotFoundException('Revision not found.');
        }

        $documentRow = BuilderDocument::query()->find($revision->document_id);

        if ($documentRow === null) {
            throw new ModelNotFoundException('Document not found.');
        }

        $snapshot = LayoutDocument::fromJson((string) $revision->blocks);
        $kind = $documentRow->{BuilderDocumentSchema::OWNER_TYPE};
        $ownerId = (int) $documentRow->{BuilderDocumentSchema::OWNER_ID};
        $languageId = $documentRow->{BuilderDocumentSchema::LANGUAGE_ID} !== null
            ? (int) $documentRow->{BuilderDocumentSchema::LANGUAGE_ID}
            : null;

        return DB::transaction(function () use ($kind, $ownerId, $languageId, $snapshot): array {
            [$target, $expectedRevision] = $this->lockTarget($kind, $ownerId, $languageId);

            $current = $this->layouts->find($target);
            $oldRefs = $this->mediaReferences->extract($current);
            $newRefs = $this->mediaReferences->extract($snapshot);

            $saved = MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                $newRefs,
                fn (): LayoutDocument => $this->layouts->save($target, $snapshot, $expectedRevision),
            );

            return ['revision' => $saved->revision];
        });
    }

    /**
     * Lock the owner row per kind (mirroring the save actions) and
     * return the target + current revision inside the transaction.
     *
     * @return array{0: LayoutTarget, 1: int}
     */
    private function lockTarget(LayoutOwnerKind $kind, int $ownerId, ?int $languageId): array
    {
        return match ($kind) {
            LayoutOwnerKind::Page => $this->lockPage($ownerId, (int) $languageId),
            LayoutOwnerKind::PageType => $this->lockPageType($ownerId, (int) $languageId),
            LayoutOwnerKind::ThemeLayout => $this->lockThemeLayout($ownerId, (int) $languageId),
            LayoutOwnerKind::Template => $this->lockTemplate($ownerId),
        };
    }

    /** @return array{0: LayoutTarget, 1: int} */
    private function lockPage(int $pageId, int $languageId): array
    {
        $locked = $this->content->lockPageLayout($pageId, $languageId);

        return [LayoutTarget::pageLanguage($pageId, $languageId), $locked->revision];
    }

    /** @return array{0: LayoutTarget, 1: int} */
    private function lockPageType(int $ownerId, int $languageId): array
    {
        BuilderPageType::query()->lockForUpdate()->findOrFail($ownerId);
        $target = LayoutTarget::pageTypeLanguage($ownerId, $languageId);

        return [$target, $this->layouts->find($target)?->revision ?? 0];
    }

    /** @return array{0: LayoutTarget, 1: int} */
    private function lockThemeLayout(int $ownerId, int $languageId): array
    {
        BuilderThemeLayout::query()->lockForUpdate()->findOrFail($ownerId);
        $target = LayoutTarget::themeLayoutLanguage($ownerId, $languageId);

        return [$target, $this->layouts->find($target)?->revision ?? 0];
    }

    /** @return array{0: LayoutTarget, 1: int} */
    private function lockTemplate(int $ownerId): array
    {
        BuilderTemplate::query()->lockForUpdate()->findOrFail($ownerId);
        $target = LayoutTarget::template($ownerId);

        return [$target, $this->layouts->find($target)?->revision ?? 0];
    }
}
