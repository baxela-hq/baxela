<?php

namespace Modules\Content\Actions\Admin\Page;

use Modules\Content\Models\Page;
use Modules\Content\Models\PageTranslation;
use Modules\Content\Schemas\Page\PageTranslationSchema;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\LayoutMediaMap;

/**
 * @return array{revision: int, layout: LayoutDocument|null, media: array<int, mixed>}
 */
class ShowPageLayoutAction extends AbstractPageLayoutAction
{
    public function __construct(
        CoreGatewayInterface $core,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {
        parent::__construct($core);
    }

    /** @return array{revision: int, layout: LayoutDocument|null, media: array<int, mixed>} */
    public function handle(int $pageId, string $language): array
    {
        $languageId = $this->resolveLanguageId($language);

        Page::query()->findOrFail($pageId);

        PageTranslation::query()
            ->where(PageTranslationSchema::PAGE_ID, $pageId)
            ->where(PageTranslationSchema::LANGUAGE_ID, $languageId)
            ->firstOrFail();

        $document = $this->layouts->find(LayoutTarget::pageLanguage($pageId, $languageId));

        return [
            'revision' => $document?->revision ?? 0,
            'layout' => $document,
            'media' => LayoutMediaMap::build(
                $this->media,
                $this->mediaReferences->extract($document)
            ),
        ];
    }
}
