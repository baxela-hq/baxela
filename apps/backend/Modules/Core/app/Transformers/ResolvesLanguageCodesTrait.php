<?php

namespace Modules\Core\Transformers;

use Modules\Core\Models\Language;
use Modules\Core\Schemas\Language\LanguageSchema;

trait ResolvesLanguageCodesTrait
{
    /** @var array<int, string> */
    private array $mapCodes = [];

    protected function languageCode(
        int $languageId
    ): string {
        if (! array_key_exists($languageId, $this->mapCodes)) {
            $this->mapCodes = $this->languageResolve();
        }

        return $this->mapCodes[$languageId] ?? '';
    }

    /**
     * Every language code, active or not: a translation row keeps pointing at
     * the language it was written in after that language is disabled, and the
     * admin still has to render it. Only an unknown id resolves to no code.
     *
     * @return array<int, string>
     */
    private function languageResolve(): array
    {
        return Language::query()
            ->pluck(LanguageSchema::CODE, LanguageSchema::ID)
            ->toArray();
    }
}
