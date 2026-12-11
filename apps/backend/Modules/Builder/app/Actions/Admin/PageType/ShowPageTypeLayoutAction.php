<?php

namespace Modules\Builder\Actions\Admin\PageType;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Modules\Builder\Models\BuilderPageType;
use Modules\Builder\Schemas\BuilderPageType\BuilderPageTypeSchema;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\LayoutMediaMap;

/**
 * E3: the store's saved layout for a page type (product/category) in a
 * language — the same {revision, layout, media} shape the page editor
 * consumes. A type never edited yet (no owner row, or no saved
 * document) answers revision 0 + null layout, exactly like a page
 * whose layout was never saved.
 */
class ShowPageTypeLayoutAction extends AbstractPageTypeLayoutAction
{
    public function __construct(
        CoreGatewayInterface $core,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {
        parent::__construct($core);
    }

    /** @return array{revision: int, state: string, layout: LayoutDocument|null, media: array<int, mixed>} */
    public function handle(string $type, string $language): array
    {
        if (! BuilderPageType::isKnownType($type)) {
            throw new ModelNotFoundException('Unknown page type.');
        }

        $languageId = $this->resolveLanguageId($language);

        $typeRow = BuilderPageType::query()
            ->where(BuilderPageTypeSchema::TYPE, $type)
            ->first();

        $document = null;
        if ($typeRow !== null) {
            $target = LayoutTarget::pageTypeLanguage((int) $typeRow->getKey(), $languageId);
            $document = $this->layouts->find($target);
        }

        return [
            'revision' => $document === null ? 0 : $document->revision,
            'state' => $this->stateOf($document),
            'layout' => $document,
            'media' => LayoutMediaMap::build(
                $this->media,
                $this->mediaReferences->extract($document)
            ),
        ];
    }

    /**
     * The same document state the theme layouts expose: "document"
     * (blocks present), "empty" (a saved zero-block document — the
     * merchant's deliberate disable, never inherited across languages)
     * and "missing" (never saved in this language). The admin editor
     * ignores it; the storefront fallback chain consumes it.
     */
    private function stateOf(?LayoutDocument $document): string
    {
        if ($document === null) {
            return 'missing';
        }

        return $document->blocks() === [] ? 'empty' : 'document';
    }
}
