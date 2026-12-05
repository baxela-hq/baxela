<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Support\Facades\DB;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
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
 * Save a page layout (plan §5.2): owner locked inside the transaction
 * by ContentGateway::lockPageLayout, revision checked against the
 * locked snapshot, media reference-change rule, then the gateway save.
 */
class SavePageLayoutAction extends AbstractPageLayoutAction
{
    public function __construct(
        CoreGatewayInterface $core,
        private readonly ContentGatewayInterface $content,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {
        parent::__construct($core);
    }

    /** @return array{revision: int, layout: LayoutDocument|null, media: array<int, mixed>} */
    public function handle(int $pageId, string $language, LayoutDocument $document, int $expectedRevision): array
    {
        return DB::transaction(function () use ($pageId, $language, $document, $expectedRevision): array {
            $languageId = $this->resolveLanguageId($language);
            $target = LayoutTarget::pageLanguage($pageId, $languageId);

            $locked = $this->content->lockPageLayout($pageId, $languageId);

            if ($locked->revision !== $expectedRevision) {
                throw new LayoutConflictException($locked->revision);
            }

            $oldRefs = $this->mediaReferences->extract($locked->document);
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
