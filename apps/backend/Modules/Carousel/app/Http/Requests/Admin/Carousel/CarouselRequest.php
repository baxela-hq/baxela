<?php

namespace Modules\Carousel\Http\Requests\Admin\Carousel;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema as CTSchema;
use Modules\Core\Http\Requests\ResolvesLanguagesTrait;
use Modules\Core\Rules\ScopedUnique;

class CarouselRequest extends FormRequest
{
    use ResolvesLanguagesTrait;

    protected function prepareForValidation(): void
    {
        $this->resolveLanguages();
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            CarouselSchema::SLUG => ['required', 'string', 'max:255', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                new ScopedUnique(CarouselSchema::TABLE, CarouselSchema::SLUG, is_null($id) ? null : (int) $id)],

            CarouselSchema::IS_ACTIVE => ['required', 'boolean'],

            CarouselSchema::RES_TRANSLATIONS => ['required', 'array', 'min:1'],
            CarouselSchema::RES_TRANSLATIONS.'.*.'.CTSchema::REQ_LANGUAGE => ['required', 'string', 'distinct', 'size:2',
                Rule::in(array_keys($this->languageMap))],
            CarouselSchema::RES_TRANSLATIONS.'.*.'.CTSchema::LANGUAGE_ID => ['required', 'integer'],
            CarouselSchema::RES_TRANSLATIONS.'.*.'.CTSchema::TITLE => ['required', 'string', 'max:255'],
            CarouselSchema::RES_TRANSLATIONS.'.*.'.CTSchema::DESCRIPTION => ['nullable', 'string'],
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
