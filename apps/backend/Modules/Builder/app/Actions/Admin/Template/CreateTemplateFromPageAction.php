<?php

namespace Modules\Builder\Actions\Admin\Template;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderTemplate;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateSchema;
use Modules\Builder\Schemas\BuilderTemplate\BuilderTemplateStatusEnum;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Core\Support\Layout\LayoutMediaMap;
use Modules\Core\Support\Media\MediaReferenceLocks;

/**
 * Save a page layout as a template (plan §5.2): the page is locked
 * through ContentGateway, block ids regenerated, the page's media
 * references count as old.
 */
class CreateTemplateFromPageAction extends AbstractTemplateAction
{
    public function __construct(
        private readonly ContentGatewayInterface $content,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
        private readonly CoreGatewayInterface $core,
    ) {}

    /** @return array<string, mixed> */
    public function handle(string $name, ?int $thumbnailMediaId, int $pageId, string $language): array
    {
        return DB::transaction(function () use ($name, $thumbnailMediaId, $pageId, $language): array {
            $normalized = self::normalizeName($name);
            $this->assertTemplateCapacity();
            $this->assertNameAvailable($normalized);

            $languageId = $this->resolveLanguageId($language);
            $locked = $this->content->lockPageLayout($pageId, $languageId);
            if ($locked->document === null) {
                throw new ModelNotFoundException('Page layout not found.');
            }

            $newDocument = $locked->document->withRegeneratedBlockIds();
            $oldRefs = $this->mediaReferences->extract($locked->document);
            $newRefs = $this->mediaReferences->extract($newDocument);
            if ($thumbnailMediaId !== null) {
                $newRefs[] = $thumbnailMediaId;
            }

            $payload = MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                $newRefs,
                function () use ($normalized, $thumbnailMediaId, $newDocument): array {
                    $template = BuilderTemplate::query()->create([
                        BuilderTemplateSchema::NAME => $normalized,
                        BuilderTemplateSchema::STATUS => BuilderTemplateStatusEnum::Draft,
                        BuilderTemplateSchema::THUMBNAIL_MEDIA_ID => $thumbnailMediaId,
                    ]);
                    $saved = $this->layouts->save(
                        LayoutTarget::template((int) $template->getKey()),
                        $newDocument,
                        0
                    );

                    return ['template' => $template, 'saved' => $saved];
                }
            );

            return [
                'template' => $payload['template'],
                'revision' => $payload['saved']->revision,
                'layout' => $payload['saved'],
                'media' => LayoutMediaMap::build($this->media, $this->mediaReferences->extract($payload['saved'])),
                'thumbnail' => $thumbnailMediaId !== null
                    ? (LayoutMediaMap::build($this->media, [$thumbnailMediaId])[$thumbnailMediaId] ?? null)
                    : null,
            ];
        });
    }

    private function resolveLanguageId(string $code): int
    {
        foreach ($this->core->getActiveLanguages() as $language) {
            if ($language->{LanguageSchema::CODE} === $code) {
                return (int) $language->getKey();
            }
        }

        throw new ModelNotFoundException('Language not found.');
    }
}
