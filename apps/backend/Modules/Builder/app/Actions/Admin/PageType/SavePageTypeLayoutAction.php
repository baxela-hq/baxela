<?php

namespace Modules\Builder\Actions\Admin\PageType;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderPageType;
use Modules\Builder\Schemas\BuilderPageType\BuilderPageTypeSchema;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\Exceptions\LayoutConflictException;
use Modules\Core\Support\Layout\LayoutMediaMap;
use Modules\Core\Support\Media\MediaReferenceLocks;

/**
 * Save a page-type layout (E3), the §5.2 ordering applied to the page
 * type's own owner row: the row is locked first (created lazily under
 * the lock), media reference-change rule, then the gateway save —
 * which re-checks the revision and refuses stale writers.
 */
class SavePageTypeLayoutAction extends AbstractPageTypeLayoutAction
{
    public function __construct(
        CoreGatewayInterface $core,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {
        parent::__construct($core);
    }

    /** @return array{revision: int, layout: LayoutDocument, media: array<int, mixed>} */
    public function handle(string $type, string $language, LayoutDocument $document, int $expectedRevision): array
    {
        if (! BuilderPageType::isKnownType($type)) {
            throw new ModelNotFoundException('Unknown page type.');
        }

        return DB::transaction(function () use ($type, $language, $document, $expectedRevision): array {
            $languageId = $this->resolveLanguageId($language);

            // The owner row locked first — created under the lock when a
            // store saves a page-type layout for the first time.
            $typeRow = BuilderPageType::query()
                ->lockForUpdate()
                ->firstOrCreate([
                    BuilderPageTypeSchema::TYPE => $type,
                ]);

            $target = LayoutTarget::pageTypeLanguage((int) $typeRow->getKey(), $languageId);

            $current = $this->layouts->find($target);
            $currentRevision = $current === null ? 0 : $current->revision;

            if ($currentRevision !== $expectedRevision) {
                throw new LayoutConflictException($currentRevision);
            }

            $oldRefs = $this->mediaReferences->extract($current);
            $newRefs = $this->mediaReferences->extract($document);

            $saved = MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                $newRefs,
                fn (): LayoutDocument => $this->layouts->save($target, $document, $expectedRevision)
            );

            return [
                'revision' => $saved->revision,
                'layout' => $saved,
                'media' => LayoutMediaMap::build($this->media, $newRefs),
            ];
        });
    }
}
