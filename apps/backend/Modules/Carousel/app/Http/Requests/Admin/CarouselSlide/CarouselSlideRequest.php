<?php

namespace Modules\Carousel\Http\Requests\Admin\CarouselSlide;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\Validator;
use Modules\Carousel\Rules\CarouselUrlRule;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTargetEnum;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema as CSTSchema;
use Modules\Core\Http\Requests\ResolvesLanguagesTrait;

class CarouselSlideRequest extends FormRequest
{
    use ResolvesLanguagesTrait;

    protected function prepareForValidation(): void
    {
        $this->resolveLanguages();
    }

    public function withValidator(Validator $validator): void
    {
        // The link target only means something together with a URL.
        $validator->after(function (Validator $validator): void {
            if (blank($this->input(CarouselSlideSchema::URL)) && ! blank($this->input(CarouselSlideSchema::TARGET))) {
                $validator->errors()->add(
                    CarouselSlideSchema::TARGET,
                    __('The target may only be set when a URL is present.')
                );
            }
        });
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            CarouselSlideSchema::POSITION => ['nullable', 'integer', 'min:1'],

            CarouselSlideSchema::IS_ACTIVE => ['required', 'boolean'],

            CarouselSlideSchema::IMAGE_MEDIA_ID => ['required', 'integer'],
            CarouselSlideSchema::IMAGE_URL => ['required', 'string', 'max:500'],

            CarouselSlideSchema::URL => ['nullable', 'string', 'max:500', new CarouselUrlRule],
            CarouselSlideSchema::TARGET => ['nullable', new Enum(CarouselSlideTargetEnum::class)],

            CarouselSlideSchema::RES_TRANSLATIONS => ['required', 'array', 'min:1'],
            CarouselSlideSchema::RES_TRANSLATIONS.'.*.'.CSTSchema::REQ_LANGUAGE => ['required', 'string', 'distinct', 'size:2',
                Rule::in(array_keys($this->languageMap))],
            CarouselSlideSchema::RES_TRANSLATIONS.'.*.'.CSTSchema::LANGUAGE_ID => ['required', 'integer'],
            CarouselSlideSchema::RES_TRANSLATIONS.'.*.'.CSTSchema::TITLE => ['required', 'string', 'max:255'],
            CarouselSlideSchema::RES_TRANSLATIONS.'.*.'.CSTSchema::DESCRIPTION => ['nullable', 'string', 'max:255'],
            CarouselSlideSchema::RES_TRANSLATIONS.'.*.'.CSTSchema::BUTTON_TEXT => ['nullable', 'string', 'max:255'],
            CarouselSlideSchema::RES_TRANSLATIONS.'.*.'.CSTSchema::ALT_TEXT => ['nullable', 'string', 'max:255'],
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
