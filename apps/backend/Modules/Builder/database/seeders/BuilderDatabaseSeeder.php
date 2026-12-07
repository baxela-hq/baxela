<?php

namespace Modules\Builder\Database\Seeders;

use Illuminate\Database\Seeder;

class BuilderDatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // First-party block manifests are canonical JSON under
        // contracts/ (plan §3.3). The default store's theme-layout
        // compositions seed through their own seeder (theme
        // composition: one-time, existence-guarded).
        $this->call([
            BuilderThemeLayoutSeeder::class,
        ]);
    }
}
