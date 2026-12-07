<?php

namespace Modules\Builder\Actions\Admin\ThemeLayout;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Modules\Builder\Models\BuilderThemeLayout;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Core\Support\Themes\ThemeRegistry;

abstract class AbstractThemeLayoutAction
{
    public function __construct(protected CoreGatewayInterface $core) {}

    /** An active store language id for the code, else 404 (plan §7.2). */
    protected function resolveLanguageId(string $code): int
    {
        foreach ($this->core->getActiveLanguages() as $language) {
            if ($language->{LanguageSchema::CODE} === $code) {
                return (int) $language->getKey();
            }
        }

        throw new ModelNotFoundException('Language not found.');
    }

    /** A registered block theme, else 404 — coded themes own no layouts. */
    protected function assertBlockTheme(string $theme): void
    {
        if (! ThemeRegistry::isBlockTheme($theme)) {
            throw new ModelNotFoundException('Unknown block theme.');
        }
    }

    /** A known region, else 404. */
    protected function assertKnownRegion(string $region): void
    {
        if (! BuilderThemeLayout::isKnownRegion($region)) {
            throw new ModelNotFoundException('Unknown theme region.');
        }
    }
}
