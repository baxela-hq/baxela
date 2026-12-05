<?php

namespace Modules\Content\Actions\Admin\Page;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Core\Contracts\Gateways\Builder\TemplateGatewayInterface;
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
 * Apply a template to a page (plan §5.2): template locked before the
 * page, block ids regenerated, the template's media references count
 * as old so a dangling image in the template never blocks the copy.
 */
class ApplyPageTemplateAction extends AbstractPageLayoutAction
{
    public function __construct(
        CoreGatewayInterface $core,
        private readonly TemplateGatewayInterface $templates,
        private readonly ContentGatewayInterface $content,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {
        parent::__construct($core);
    }

    /** @return array{revision: int, layout: LayoutDocument|null, media: array<int, mixed>} */
    public function handle(int $pageId, string $language, int $templateId, int $expectedRevision): array
    {
        return DB::transaction(function () use ($pageId, $language, $templateId, $expectedRevision): array {
            $languageId = $this->resolveLanguageId($language);

            $templateDocument = $this->templates->lockDocument($templateId);
            if ($templateDocument === null) {
                throw new ModelNotFoundException('Template not found.');
            }

            $locked = $this->content->lockPageLayout($pageId, $languageId);

            if ($locked->revision !== $expectedRevision) {
                throw new LayoutConflictException($locked->revision);
            }

            $newDocument = $templateDocument->withRegeneratedBlockIds();

            $oldRefs = array_values(array_unique(array_merge(
                $this->mediaReferences->extract($locked->document),
                $this->mediaReferences->extract($templateDocument),
            )));
            $newRefs = $this->mediaReferences->extract($newDocument);

            $saved = MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                $newRefs,
                fn (): LayoutDocument => $this->layouts->save(
                    LayoutTarget::pageLanguage($pageId, $languageId),
                    $newDocument,
                    $expectedRevision
                )
            );

            return [
                'revision' => $saved->revision,
                'layout' => $saved,
                'media' => LayoutMediaMap::build($this->media, $newRefs),
            ];
        });
    }
}
