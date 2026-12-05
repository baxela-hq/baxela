<?php

namespace Modules\Builder\Actions\Admin\Template;

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Exceptions\BaseException;
use Modules\Core\Support\Layout\LayoutMediaMap;
use Modules\Core\Support\Media\MediaReferenceLocks;

/**
 * Create a template (plan §5.2): name capacity and uniqueness, the
 * reference-change media rule, then the row and its layout.
 */
class CreateTemplateAction extends AbstractTemplateAction
{
    public function __construct(
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {}

    /** @return array<string, mixed> */
    public function handle(string $name, BuilderTemplateStatusEnum $status, ?int $thumbnailMediaId, LayoutDocument $document): array
    {
        return DB::transaction(function () use ($name, $status, $thumbnailMediaId, $document): array {
            $normalized = self::normalizeName($name);
            $this->assertTemplateCapacity();
            $this->assertNameAvailable($normalized);

            $newRefs = $this->mediaReferences->extract($document);
            if ($thumbnailMediaId !== null) {
                $newRefs[] = $thumbnailMediaId;
            }

            try {
                $payload = MediaReferenceLocks::forReferenceChange(
                    $this->media,
                    [],
                    $newRefs,
                    function () use ($normalized, $status, $thumbnailMediaId, $document): array {
                        $template = BuilderTemplate::query()->create([
                            BuilderTemplateSchema::NAME => $normalized,
                            BuilderTemplateSchema::STATUS => $status,
                            BuilderTemplateSchema::THUMBNAIL_MEDIA_ID => $thumbnailMediaId,
                        ]);
                        $saved = $this->layouts->save(
                            LayoutTarget::template((int) $template->getKey()),
                            $document,
                            0
                        );

                        return ['template' => $template, 'saved' => $saved];
                    }
                );
            } catch (QueryException $e) {
                if (str_contains(strtolower($e->getMessage()), 'unique')) {
                    throw new BaseException('builder.layout.template_name_taken', 422);
                }
                throw $e;
            }

            /** @var BuilderTemplate $template */
            $template = $payload['template'];
            /** @var LayoutDocument $saved */
            $saved = $payload['saved'];

            return [
                'template' => $template,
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
