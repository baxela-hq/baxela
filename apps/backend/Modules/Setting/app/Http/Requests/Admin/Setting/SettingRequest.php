<?php

namespace Modules\Setting\Http\Requests\Admin\Setting;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\Rules\In;
use Modules\Core\Http\Requests\ResolvesLanguagesTrait;
use Modules\Core\Models\Currency;
use Modules\Core\Models\Language;
use Modules\Core\Schemas\Currency\CurrencySchema;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Core\Support\Themes\ThemeRegistry;
use Modules\Setting\Models\Setting;
use Modules\Setting\Schemas\Setting\SettingNameEnum;
use Modules\Setting\Schemas\Setting\SettingSchema;
use Modules\Setting\Schemas\Translation\TranslationSchema as TSchema;

class SettingRequest extends FormRequest
{
    use ResolvesLanguagesTrait;

    protected function prepareForValidation(): void
    {
        /** @var list<array<string, mixed>> $input */
        $input = $this->input();
        $items = collect((array) $input);

        $codes = [];
        foreach ($items as $setting) {
            foreach ($setting[SettingSchema::RES_TRANSLATIONS] ?? [] as $translation) {
                if (is_array($translation) && isset($translation[TSchema::LANGUAGE])) {
                    $codes[] = (string) $translation[TSchema::LANGUAGE];
                }
            }
        }
        $codes = array_values(array_unique($codes));

        if (empty($codes)) {
            return;
        }

        $this->languageMap = Language::query()
            ->whereIn(LanguageSchema::CODE, $codes)
            ->pluck(LanguageSchema::ID, LanguageSchema::CODE)
            ->toArray();

        if (empty($this->languageMap)) {
            return;
        }

        $settings = $items->map(function ($setting) {
            if (! empty($setting[SettingSchema::RES_TRANSLATIONS])) {
                $setting[SettingSchema::RES_TRANSLATIONS] = collect((array) $setting[SettingSchema::RES_TRANSLATIONS])
                    ->map(function ($translation) {
                        $translation[TSchema::LANGUAGE_ID] = $this->languageMap[$translation[TSchema::LANGUAGE]] ?? null;

                        return $translation;
                    })->all();
            }

            return $setting;
        })->all();

        $this->replace($settings);
    }

    /** @return array<string, array<int, string|Enum|In>> */
    public function rules(): array
    {
        $rules = [
            '*.'.SettingSchema::NAME => ['required', 'string', new Enum(SettingNameEnum::class)],
            '*.'.SettingSchema::RES_TRANSLATIONS => ['nullable', 'array'],
            '*.'.SettingSchema::RES_TRANSLATIONS.'.*.'.TSchema::LANGUAGE => ['required_with:*.'.SettingSchema::RES_TRANSLATIONS, 'string',
                Rule::in(array_keys($this->languageMap))],
            '*.'.SettingSchema::RES_TRANSLATIONS.'.*.'.TSchema::LANGUAGE_ID => ['required_with:*.'.SettingSchema::RES_TRANSLATIONS, 'integer'],
            '*.'.SettingSchema::RES_TRANSLATIONS.'.*.'.TSchema::VALUE => ['required_with:*.'.SettingSchema::RES_TRANSLATIONS, 'string'],
        ];

        // Nullable values (reviews F12 + settings-theme fix): the FX
        // credential — explicit null clears it, "" keeps it, "********" is
        // the masked placeholder and is never an acceptable submission —
        // and the optional store legal-identity fields, which the admin
        // form submits for every rendered input and which are legitimately
        // blank (ConvertEmptyStringsToNull delivers them as null; the
        // value column is nullable text). Every other setting keeps
        // required|string.
        $nullableNames = [
            SettingNameEnum::FX_API_KEY->value => ['nullable', 'string', 'max:255'],
            SettingNameEnum::STORE_LEGAL_NAME->value => ['nullable', 'string'],
            SettingNameEnum::STORE_LEGAL_ADDRESS->value => ['nullable', 'string'],
            SettingNameEnum::STORE_TAX_ID->value => ['nullable', 'string'],
            SettingNameEnum::STORE_CONTACT->value => ['nullable', 'string'],
        ];

        foreach (array_keys($this->input()) as $index) {
            $name = $this->input("$index.".SettingSchema::NAME);

            $rules["$index.".SettingSchema::VALUE] = array_merge(
                $nullableNames[$name] ?? ['required', 'string'],
                [function (string $attribute, mixed $value, \Closure $fail) {
                    $this->validateValue($attribute, $value, $fail);
                }],
            );
        }

        return $rules;
    }

    /**
     * Per-name value constraints (keyed off the sibling name input).
     */
    protected function validateValue(string $attribute, mixed $value, \Closure $fail): void
    {
        $name = request()->input(str_replace('.'.SettingSchema::VALUE, '.'.SettingSchema::NAME, $attribute));

        // Document prefixes (multi-tenancy §6.9): cosmetic but they land
        // in PDF file names — alnum/dash only, short.
        if ($name === SettingNameEnum::DOCUMENT_PREFIX_INVOICE->value
            || $name === SettingNameEnum::DOCUMENT_PREFIX_CREDIT_NOTE->value) {
            if (! is_string($value) || $value === '' || ! preg_match('/^[A-Za-z0-9-]{1,10}$/', $value)) {
                $fail('The document prefix must be 1-10 letters, digits or dashes.');

                return;
            }
        }

        if ($name === SettingNameEnum::PLATFORM_IDENTITY->value) {
            $identity = json_decode((string) $value, true);

            if (
                ! is_array($identity)
                || ! isset($identity['name'], $identity['url'])
                || ! is_string($identity['name']) || $identity['name'] === ''
                || ! is_string($identity['url']) || $identity['url'] === ''
            ) {
                $fail('The platform identity must be a JSON object with a non-empty name and url.');
            }

            return;
        }

        if ($name === SettingNameEnum::FX_API_KEY->value) {
            if ($value === Setting::MASKED_VALUE) {
                $fail('The masked placeholder is not a valid API key — submit a new key, empty to keep, or clear the field.');
            }

            return;
        }

        if ($name === SettingNameEnum::FX_AUTO_SYNC_ENABLED->value
            && ! in_array($value, ['0', '1'], true)) {
            $fail('The FX auto-sync toggle must be 0 or 1.');
        }

        if ($name === SettingNameEnum::FX_PROVIDER->value
            && ! array_key_exists((string) $value, (array) config('core.fx.providers', []))) {
            $fail('The FX provider is not registered.');
        }

        if ($name === SettingNameEnum::FX_SYNC_INTERVAL_HOURS->value
            && (! is_numeric($value) || (int) $value < 1 || (int) $value > 8760)) {
            $fail('The FX sync interval must be between 1 and 8760 hours.');
        }

        if ($name === SettingNameEnum::FX_SYNC_STATUS->value) {
            // Machine-managed by the sync engine (review F12) — the
            // endpoint never accepts writes for it.
            $fail('The FX sync status is managed by the system and cannot be edited.');
        }

        if ($name === SettingNameEnum::TIMEZONE->value
            && ! in_array($value, \DateTimeZone::listIdentifiers(), true)) {
            $fail('The timezone must be a valid timezone identifier.');
        }

        // The store defaults may only reference active core records — the
        // admin dropdowns list active rows, and the API must not accept a
        // deactivated (or unknown) id behind the UI's back.
        if ($name === SettingNameEnum::LANGUAGE_ID->value
            && ! Language::query()
                ->where(LanguageSchema::ID, $value)
                ->where(LanguageSchema::IS_ACTIVE, true)
                ->exists()) {
            $fail('The default language must be an active language.');
        }

        if ($name === SettingNameEnum::CURRENCY_ID->value
            && ! Currency::query()
                ->where(CurrencySchema::ID, $value)
                ->where(CurrencySchema::IS_ACTIVE, true)
                ->exists()) {
            $fail('The default currency must be an active currency.');
        }

        if ($name === SettingNameEnum::PRICES_INCLUDE_TAX->value
            && ! in_array($value, ['0', '1'], true)) {
            $fail('The pricing mode must be 0 or 1.');
        }

        // Storefront themes come from the canonical registry
        // (contracts/themes.json → ThemeRegistry) — the setting must not
        // accept values the storefront would silently fall back from.
        if ($name === SettingNameEnum::STOREFRONT_THEME->value
            && ! ThemeRegistry::has((string) $value)) {
            $fail('The storefront theme is not registered.');
        }

        // Global style kit (Phase 4C): a JSON object rendered into a
        // <style> element by the storefront shell, so keys are an
        // allowlist and values are constrained to shapes that cannot
        // break out of a CSS declaration (hex colors; font stacks of
        // letters/digits/spaces/commas/quotes/hyphens only).
        if ($name === SettingNameEnum::STYLE_KIT->value) {
            $kit = json_decode((string) $value, true);

            if (! is_array($kit)) {
                $fail('The style kit must be a JSON object.');

                return;
            }

            foreach (array_keys($kit) as $key) {
                if ($key !== 'colors' && $key !== 'fontFamily') {
                    $fail('The style kit contains an unknown field.');
                    break;
                }
            }

            $colors = $kit['colors'] ?? [];
            if (! is_array($colors)) {
                $fail('The style kit colors must be an object.');
            } else {
                $allowedColors = ['primary', 'accent', 'background', 'foreground', 'muted', 'border'];
                foreach ($colors as $colorName => $colorValue) {
                    if (! in_array($colorName, $allowedColors, true)
                        || ! is_string($colorValue)
                        || preg_match('/^#[0-9a-fA-F]{6}$/', $colorValue) !== 1) {
                        $fail('The style kit colors must be #rrggbb values for the supported tokens.');
                        break;
                    }
                }
            }

            $fontFamily = $kit['fontFamily'] ?? null;
            if ($fontFamily !== null
                && (! is_string($fontFamily)
                    || mb_strlen($fontFamily) > 120
                    || preg_match('/^[A-Za-z0-9\s\-,\'"]+$/', $fontFamily) !== 1)) {
                $fail('The style kit font family must be a plain font stack.');
            }
        }
    }

    public function authorize(): bool
    {
        return true;
    }
}
