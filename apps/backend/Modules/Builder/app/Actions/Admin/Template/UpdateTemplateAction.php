<?php

namespace Modules\Builder\Actions\Admin\Template;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\Exceptions\LayoutConflictException;
use Modules\Core\Support\Layout\LayoutMediaMap;
use Modules\Core\Support\Media\MediaReferenceLocks;

class UpdateTemplateAction extends AbstractTemplateAction
{
    public function __construct(
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {}

    /** @return array<string, mixed> */
    public function handle(int $id, string $name, BuilderTemplateStatusEnum $status, ?int $thumbnailMediaId, LayoutDocument $document, int $expectedRevision): array
    {
        return DB::transaction(function () use ($id, $name, $status, $thumbnailMediaId, $document, $expectedRevision): array {
            $template = BuilderTemplate::query()->lockForUpdate()->find($id);
            if ($template === null) {
                throw new ModelNotFoundException('Template not found.');
            }

            $target = LayoutTarget::template($id);
            $current = $this->layouts->find($target);
            $currentRevision = $current === null ? 0 : $current->revision;
            if ($currentRevision !== $expectedRevision) {
                throw new LayoutConflictException($currentRevision);
            }

            $normalized = self::normalizeName($name);
            $this->assertNameAvailable($normalized, $id);

            $oldRefs = $this->mediaReferences->extract($current);
            $currentThumb = $template->{BuilderTemplateSchema::THUMBNAIL_MEDIA_ID};
            if ($currentThumb !== null) {
                $oldRefs[] = (int) $currentThumb;
            }
            $newRefs = $this->mediaReferences->extract($document);
            if ($thumbnailMediaId !== null) {
                $newRefs[] = $thumbnailMediaId;
            }

            $saved = MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                $newRefs,
                function () use ($template, $normalized, $status, $thumbnailMediaId, $document, $target, $expectedRevision): LayoutDocument {
                    $template->update([
                        BuilderTemplateSchema::NAME => $normalized,
                        BuilderTemplateSchema::STATUS => $status,
                        BuilderTemplateSchema::THUMBNAIL_MEDIA_ID => $thumbnailMediaId,
                    ]);

                    return $this->layouts->save($target, $document, $expectedRevision);
                }
            );

            return [
                'template' => $template->refresh(),
                'revision' => $saved->revision,
                'layout' => $saved,
                'media' => LayoutMediaMap::build($this->media, $this->mediaReferences->extract($saved)),
                'thumbnail' => $thumbnailMediaId !== null
                    ? (LayoutMediaMap::build($this->media, [$thumbnailMediaId])[$thumbnailMediaId] ?? null)
                    : null,
            ];
        });
    }
}
