<?php

namespace Modules\Carousel\Http\Requests\Admin\CarouselSlide;

use Illuminate\Foundation\Http\FormRequest;

class ReorderCarouselSlidesRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // The complete ordered id list of the carousel's slides — the
            // new order of every slide, never a partial patch.
            'slides' => ['required', 'array', 'min:1'],
            'slides.*' => ['required', 'integer', 'distinct'],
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
