<?php

namespace Modules\Carousel\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Carousel\Models\CarouselTranslation;
use Modules\Carousel\Schemas\Carousel\CarouselTranslationSchema;

/** @extends Factory<CarouselTranslation> */
class CarouselTranslationFactory extends Factory
{
    /**
     * The name of the factory's corresponding model.
     */
    protected $model = CarouselTranslation::class;

    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            CarouselTranslationSchema::CAROUSEL_ID => null,
            CarouselTranslationSchema::LANGUAGE_ID => 1,
            CarouselTranslationSchema::TITLE => $this->faker->words(2, true),
            CarouselTranslationSchema::DESCRIPTION => $this->faker->sentence(),
        ];
    }
}
