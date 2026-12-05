<?php

namespace Modules\Builder\Actions\Admin\Template;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Media\MediaReferenceLocks;

class DeleteTemplateAction extends AbstractTemplateAction
{
    public function __construct(
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {}

    public function handle(int $id): bool
    {
        return DB::transaction(function () use ($id): bool {
            $template = BuilderTemplate::query()->lockForUpdate()->find($id);
            if ($template === null) {
                throw new ModelNotFoundException('Template not found.');
            }

            $target = LayoutTarget::template($id);
            $current = $this->layouts->find($target);

            $oldRefs = $this->mediaReferences->extract($current);
            $thumb = $template->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID};
            if ($thumb !== null) {
                $oldRefs[] = (int) $thumb;
            }

            return MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                [],
                function () use ($template, $target): bool {
                    $this->layouts->delete($target);

                    return (bool) $template->delete();
                }
            );
        });
    }
}
