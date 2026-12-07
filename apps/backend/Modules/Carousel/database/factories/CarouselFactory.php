<?php

namespace Modules\Carousel\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Schemas\Carousel\CarouselSchema;

/** @extends Factory<Carousel> */
class CarouselFactory extends Factory
{
    /**
     * The name of the factory's corresponding model.
     */
    protected $model = Carousel::class;

    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            CarouselSchema::SLUG => $this->faker->unique()->slug(2),
            CarouselSchema::IS_ACTIVE => $this->faker->boolean(),
        ];
    }
}
