<?php

namespace Modules\Builder\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Builder\Actions\Admin\ThemeLayout\InitializeThemeLayoutAction;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Core\Support\Themes\ThemeRegistry;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

/**
 * Theme composition: the existing/demo store's block-theme layouts,
 * through the same one-time initializer the provisioning listener and
 * the Show path use — existence-guarded, non-destructive, safe to
 * re-run (a customized or deliberately emptied region is never
 * reseeded; the marker owns that decision, not the documents).
 */
class BuilderThemeLayoutSeeder extends Seeder
{
    use SeedsDefaultTenant;

    public function run(): void
    {
        $this->inDefaultTenant(function (): void {
            $regions = [
                BuilderThemeLayoutSchema::REGION_HEADER,
                BuilderThemeLayoutSchema::REGION_FOOTER,
                BuilderThemeLayoutSchema::REGION_HOME,
            ];

            $themes = array_filter(
                ThemeRegistry::all(),
                static fn (array $theme): bool => ($theme['type'] ?? null) === 'block'
            );

            foreach (array_keys($themes) as $theme) {
                foreach ($regions as $region) {
                    app(InitializeThemeLayoutAction::class)->handle((string) $theme, $region);
                }
            }
        });
    }
}
