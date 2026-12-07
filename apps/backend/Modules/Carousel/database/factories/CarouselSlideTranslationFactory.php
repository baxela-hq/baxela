<?php

namespace Modules\Carousel\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Carousel\Models\CarouselSlideTranslation;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideTranslationSchema;

/** @extends Factory<CarouselSlideTranslation> */
class CarouselSlideTranslationFactory extends Factory
{
    /**
     * The name of the factory's corresponding model.
     */
    protected $model = CarouselSlideTranslation::class;

    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            CarouselSlideTranslationSchema::SLIDE_ID => null,
            CarouselSlideTranslationSchema::LANGUAGE_ID => 1,
            CarouselSlideTranslationSchema::TITLE => $this->faker->words(2, true),
            CarouselSlideTranslationSchema::DESCRIPTION => $this->faker->sentence(),
            CarouselSlideTranslationSchema::BUTTON_TEXT => $this->faker->words(1, true),
            CarouselSlideTranslationSchema::ALT_TEXT => $this->faker->words(3, true),
        ];
    }
}
