<?php

namespace Modules\Builder\Actions\Admin\Template;

use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\LayoutMediaMap;

class ListTemplatesAction extends AbstractTemplateAction
{
    public function __construct(private readonly MediaGatewayInterface $media) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function handle(): array
    {
        $templates = BuilderTemplate::query()
            ->orderBy(BuilderTemplateSchema::NAME)
            ->orderBy(BuilderTemplateSchema::ID)
            ->get();

        $thumbIds = $templates
            ->map(fn (BuilderTemplate $t) => $t->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID})
            ->filter()
            ->map(fn ($id): int => (int) $id)
            ->all();
        $mediaMap = LayoutMediaMap::build($this->media, $thumbIds);

        return $templates
            ->map(fn (BuilderTemplate $t): array => [
                'template' => $t,
                'thumbnail' => isset($mediaMap[(int) $t->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID}])
                    ? $mediaMap[(int) $t->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID}]
                    : null,
            ])
            ->all();
    }
}
