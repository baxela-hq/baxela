<?php

namespace Modules\Builder\Actions\Admin\ThemeLayout;

use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderThemeLayout;
use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Builder\Support\ThemeDefaultLayouts;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutOwner;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Schemas\Language\LanguageSchema;
use Throwable;



/**
 * The one-time initialization of a theme region (theme composition),
 * review-approved order:
 *
 *  1. createOrFirst the (tenant, theme, region) owner row — the unique
 *     constraint arbitrates races; Laravel's createOrFirst wraps the
 *     create in a savepoint, so the losing transaction stays usable
 *     (PostgreSQL) and re-fetches through the write connection;
 *  2. lock the owner row FOR UPDATE and recheck — closing the
 *     check-then-act window against admin saves, which take the same
 *     lock (binding constraint);
 *  3. if initialized_at is set, return — never a second transition;
 *  4. if any language document already exists, ADOPT it: set the
 *     marker, seed nothing (a merchant save that beat the initializer
 *     owns the region);
 *  5. otherwise seed the code-defined composition for the tenant's
 *     configured default language — never the triggering request's
 *     locale (C33) — and set the marker in the same transaction.
 *
 * When the tenant's language configuration is not resolvable yet the
 * initializer marks nothing and seeds nothing: the next Show retries
 * deterministically (the lazy guarantee behind the provisioning
 * listener).
 */
class InitializeThemeLayoutAction
{
    public function __construct(
        private readonly CoreGatewayInterface $core,
        private readonly LayoutGatewayInterface $layouts,
    ) {}

    /**
     * Never throws for a missing language configuration; callers wrap
     * their own failure policy around genuine storage errors.
     */
    public function handle(string $theme, string $region): BuilderThemeLayout
    {
        return DB::transaction(function () use ($theme, $region): BuilderThemeLayout {
            /** @var BuilderThemeLayout $owner */
            $owner = BuilderThemeLayout::query()->createOrFirst([
                BuilderThemeLayoutSchema::THEME => $theme,
                BuilderThemeLayoutSchema::REGION => $region,
            ]);

            $owner = BuilderThemeLayout::query()
                ->whereKey($owner->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            if ($owner->{BuilderThemeLayoutSchema::INITIALIZED_AT} !== null) {
                return $owner;
            }

            $adopted = $this->layouts->hasAny(
                LayoutOwner::themeLayout((int) $owner->getKey()),
            );

            $languageId = $this->defaultLanguageId();

            if ($adopted || $languageId === null) {
                // An existing document is merchant-owned from here on; a
                // tenant without language config defers seeding to the
                // next attempt. Either way the marker transition only
                // completes when adoption applies — an unresolved
                // language leaves it null so the next Show retries.
                if ($adopted) {
                    $owner->forceFill([BuilderThemeLayoutSchema::INITIALIZED_AT => now()])->save();
                }

                return $owner;
            }

            $this->layouts->save(
                LayoutTarget::themeLayoutLanguage((int) $owner->getKey(), $languageId),
                ThemeDefaultLayouts::document($region),
                0,
            );

            $owner->forceFill([BuilderThemeLayoutSchema::INITIALIZED_AT => now()])->save();

            return $owner;
        });
    }

    /**
     * The tenant's configured default language — never a hardcoded
     * assumption — or null while the store has no language config.
     */
    private function defaultLanguageId(): ?int
    {
        try {
            $languages = $this->core->getActiveLanguages();
        } catch (Throwable) {
            return null;
        }

        foreach ($languages as $language) {
            if ($language->{LanguageSchema::IS_DEFAULT}) {
                return (int) $language->getKey();
            }
        }

        foreach ($languages as $language) {
            return (int) $language->getKey();
        }

        return null;
    }
}
