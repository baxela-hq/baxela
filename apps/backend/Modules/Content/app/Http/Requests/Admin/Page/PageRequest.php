<?php

namespace Modules\Content\Http\Requests\Admin\Page;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\Rules\Exists;
use Illuminate\Validation\Rules\In;
use Modules\Content\Schemas\Page\PageSchema as PSchema;
use Modules\Content\Schemas\Page\PageSeoTranslationSchema as PSTSchema;
use Modules\Content\Schemas\Page\PageStatusEnum;
use Modules\Content\Schemas\Page\PageTranslationSchema as PTSchema;
use Modules\Core\Http\Requests\ResolvesLanguagesTrait;
use Modules\Core\Rules\NotReservedSlug;

class PageRequest extends FormRequest
{
    use ResolvesLanguagesTrait;

    protected function prepareForValidation(): void
    {
        $this->resolveLanguages();
        $this->resolveLanguagesFor(PSchema::RES_SEO);
    }

    /**
     * Get the validation rules that apply to the request.
     */
    /** @return array<string, list<string|\Closure|Enum|In|Exists|NotReservedSlug>> */
    public function rules(): array
    {
        return [
            PSchema::STATUS => ['required', new Enum(PageStatusEnum::class)],
            PSchema::IMAGE_MEDIA_ID => ['nullable', 'integer'],
            PSchema::IMAGE_URL => ['nullable', 'string', 'max:500'],

            // seo
            PSchema::RES_SEO => ['nullable', 'array'],
            PSchema::RES_SEO.'.*.'.PSTSchema::REQ_LANGUAGE => ['required', 'string', 'distinct', 'size:2',
                Rule::in(array_keys($this->languageMap))],
            PSchema::RES_SEO.'.*.'.PSTSchema::LANGUAGE_ID => ['required', 'integer'],
            PSchema::RES_SEO.'.*.'.PSTSchema::META_TITLE => ['nullable', 'string', 'max:255'],
            PSchema::RES_SEO.'.*.'.PSTSchema::META_DESCRIPTION => ['nullable', 'string', 'max:255'],
            PSchema::RES_SEO.'.*.'.PSTSchema::OPEN_GRAPH_TITLE => ['nullable', 'string', 'max:255'],
            PSchema::RES_SEO.'.*.'.PSTSchema::OPEN_GRAPH_DESCRIPTION => ['nullable', 'string', 'max:255'],

            PSchema::IS_HOME => ['sometimes', 'boolean'],
            PSchema::RES_TRANSLATIONS => ['required', 'array', 'min:1'],
            PSchema::RES_TRANSLATIONS.'.*.'.PTSchema::REQ_LANGUAGE => ['required', 'string', 'distinct', 'size:2',
                Rule::in(array_keys($this->languageMap))],
            PSchema::RES_TRANSLATIONS.'.*.'.PTSchema::LANGUAGE_ID => ['required', 'integer'],
            PSchema::RES_TRANSLATIONS.'.*.'.PTSchema::TITLE => ['required', 'string', 'max:255'],
            // Duplicate slugs are suffixed when the page is saved; reserved
            // words are rejected before the action runs.
            PSchema::RES_TRANSLATIONS.'.*.'.PTSchema::SLUG => ['required', 'string', new NotReservedSlug],
            PSchema::RES_TRANSLATIONS.'.*.'.PTSchema::CONTENT => ['nullable', 'string'],
            PSchema::RES_TRANSLATIONS.'.*.'.PTSchema::DESCRIPTION => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }
}
