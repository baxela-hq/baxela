<?php

namespace Modules\Builder\Actions\Admin\ThemeLayout;

use Illuminate\Support\Facades\Log;
use Modules\Builder\Models\BuilderThemeLayout;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutMediaReferences;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Support\Layout\LayoutMediaMap;
use Throwable;

/**
 * A theme region's saved layout in a language, with the explicit
 * document state the storefront's fallback chain consumes:
 * "document" (blocks present), "empty" (a saved zero-block document —
 * the merchant's deliberate disable) and "missing" (never saved in
 * this language). Never-edited regions trigger the one-time
 * initializer first (admin and public alike); an initialization
 * failure degrades to "missing" — the coded fallback — and is logged
 * with the region for recovery.
 */
class ShowThemeLayoutAction extends AbstractThemeLayoutAction
{
    public function __construct(
        CoreGatewayInterface $core,
        private readonly LayoutGatewayInterface $layouts,
        private readonly LayoutMediaReferences $mediaReferences,
        private readonly MediaGatewayInterface $media,
        private readonly InitializeThemeLayoutAction $initializer,
    ) {
        parent::__construct($core);
    }

    /**
     * @return array{revision: int, state: string, layout: LayoutDocument|null, media: array<int, mixed>}
     */
    public function handle(string $theme, string $region, string $language): array
    {
        $this->assertBlockTheme($theme);
        $this->assertKnownRegion($region);
        $languageId = $this->resolveLanguageId($language);

        $this->initialize($theme, $region);

        $ownerRow = BuilderThemeLayout::query()
            ->where(BuilderThemeLayoutSchema::THEME, $theme)
            ->where(BuilderThemeLayoutSchema::REGION, $region)
            ->first();

        $document = null;
        if ($ownerRow !== null) {
            $document = $this->layouts->find(
                LayoutTarget::themeLayoutLanguage((int) $ownerRow->getKey(), $languageId)
            );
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

    private function stateOf(?LayoutDocument $document): string
    {
        if ($document === null) {
            return 'missing';
        }

        return $document->blocks() === [] ? 'empty' : 'document';
    }

    private function initialize(string $theme, string $region): void
    {
        try {
            $this->initializer->handle($theme, $region);
        } catch (Throwable $e) {
            // C37: a failed initialization never breaks the read — the
            // region answers "missing" and the coded fallback covers it;
            // the next Show retries. Log::withContext carries the tenant.
            report($e);
            Log::warning('Theme layout initialization failed; serving missing state.', [
                'theme' => $theme,
                'region' => $region,
            ]);
        }
    }
}
