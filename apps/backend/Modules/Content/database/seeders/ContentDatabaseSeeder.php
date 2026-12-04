<?php

namespace Modules\Content\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

class ContentDatabaseSeeder extends Seeder
{
    use SeedsDefaultTenant;

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->inDefaultTenant(function (): void {

            $this->call([
                PageSeeder::class,
                PostCategorySeeder::class,
                PostSeeder::class,
                PostCommentSeeder::class,
            ]);
        });
    }
}
