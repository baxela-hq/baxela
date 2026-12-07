<?php

namespace Modules\Builder\Actions\Admin\ThemeLayout;

use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderThemeLayout;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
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
 * Save a theme region's layout (theme composition), the §5.2 ordering
 * over the region's own owner row — the SAME row the initializer locks
 * (binding constraint: writes serialize against initialization). A
 * merchant save that beats the initializer adopts the region: the
 * marker is set and the default composition is never seeded over it.
 */
class SaveThemeLayoutAction extends AbstractThemeLayoutAction
{
    public function __construct(
        CoreGatewayInterface $core,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
    ) {
        parent::__construct($core);
    }

    /** @return array{revision: int, layout: LayoutDocument, media: array<int, mixed>} */
    public function handle(string $theme, string $region, string $language, LayoutDocument $document, int $expectedRevision): array
    {
        $this->assertBlockTheme($theme);
        $this->assertKnownRegion($region);

        return DB::transaction(function () use ($theme, $region, $language, $document, $expectedRevision): array {
            $languageId = $this->resolveLanguageId($language);

            // The owner row locked first — created under the lock when a
            // store saves a theme region for the first time.
            $owner = BuilderThemeLayout::query()->createOrFirst([
                BuilderThemeLayoutSchema::THEME => $theme,
                BuilderThemeLayoutSchema::REGION => $region,
            ]);

            $owner = BuilderThemeLayout::query()
                ->whereKey($owner->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            $target = LayoutTarget::themeLayoutLanguage((int) $owner->getKey(), $languageId);

            $current = $this->layouts->find($target);
            $currentRevision = $current === null ? 0 : $current->revision;

            if ($currentRevision !== $expectedRevision) {
                throw new LayoutConflictException($currentRevision);
            }

            $oldRefs = $this->mediaReferences->extract($current);
            $newRefs = $this->mediaReferences->extract($document);

            $saved = MediaReferenceLocks::forReferenceChange(
                $this->media,
                $oldRefs,
                $newRefs,
                fn (): LayoutDocument => $this->layouts->save($target, $document, $expectedRevision)
            );

            // The adopt rule: whatever this save creates is merchant-owned
            // from here on — the initializer can never reseed the region.
            if ($owner->{BuilderThemeLayoutSchema::INITIALIZED_AT} === null) {
                $owner->forceFill([BuilderThemeLayoutSchema::INITIALIZED_AT => now()])->save();
            }

            return [
                'revision' => $saved->revision,
                'layout' => $saved,
                'media' => LayoutMediaMap::build($this->media, $newRefs),
            ];
        });
    }
}
