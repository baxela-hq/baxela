<?php

namespace Modules\Builder\Actions\Admin\Template;

use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\LayoutMediaMap;

class ShowTemplateAction extends AbstractTemplateAction
{
    public function __construct(
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {}

    /** @return array<string, mixed> */
    public function handle(int $id): array
    {
        $template = BuilderTemplate::query()->findOrFail($id);
        $document = $this->layouts->find(LayoutTarget::template($id));
        $thumb = $template->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID};

        return [
            'template' => $template,
            'revision' => $document === null ? 0 : $document->revision,
            'layout' => $document,
            'media' => LayoutMediaMap::build($this->media, $this->mediaReferences->extract($document)),
            'thumbnail' => $thumb !== null
                ? (LayoutMediaMap::build($this->media, [(int) $thumb])[(int) $thumb] ?? null)
                : null,
        ];
    }
}
