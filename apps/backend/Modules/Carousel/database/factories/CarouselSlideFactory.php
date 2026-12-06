<?php

namespace Modules\Carousel\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Carousel\Schemas\CarouselSlide\CarouselSlideSchema;

/** @extends Factory<CarouselSlide> */
class CarouselSlideFactory extends Factory
{
    /**
     * The name of the factory's corresponding model.
     */
    protected $model = CarouselSlide::class;

    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            CarouselSlideSchema::CAROUSEL_ID => null,
            CarouselSlideSchema::POSITION => $this->faker->numberBetween(1, 100),
            CarouselSlideSchema::IS_ACTIVE => $this->faker->boolean(),
            CarouselSlideSchema::IMAGE_MEDIA_ID => 1,
            CarouselSlideSchema::IMAGE_URL => 'carousel/slides/'.$this->faker->slug(2).'.jpg',
            CarouselSlideSchema::URL => null,
            CarouselSlideSchema::TARGET => null,
        ];
    }
}
