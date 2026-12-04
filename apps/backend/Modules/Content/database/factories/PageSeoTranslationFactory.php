<?php

namespace Modules\Content\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Content\Models\Page;
use Modules\Content\Models\PageSeoTranslation;
use Modules\Content\Schemas\Page\PageSeoTranslationSchema;

/** @extends Factory<PageSeoTranslation> */
class PageSeoTranslationFactory extends Factory
{
    /**
     * The name of the factory's corresponding model.
     */
    protected $model = PageSeoTranslation::class;

    /**
     * Define the model's default state.
     */
    public function definition(): array
    {
        return [
            PageSeoTranslationSchema::PAGE_ID => Page::factory(),
            PageSeoTranslationSchema::LANGUAGE_ID => $this->faker->numberBetween(1, 2),
            PageSeoTranslationSchema::META_TITLE => $this->faker->sentence(4),
            PageSeoTranslationSchema::META_DESCRIPTION => $this->faker->sentence(10),
            PageSeoTranslationSchema::OPEN_GRAPH_TITLE => $this->faker->sentence(4),
            PageSeoTranslationSchema::OPEN_GRAPH_DESCRIPTION => $this->faker->sentence(10),
        ];
    }
}
