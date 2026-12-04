<?php

namespace Modules\Inventory\Database\Seeders;

use Illuminate\Database\Seeder;

class InventoryDatabaseSeeder extends Seeder
{
    /**
     * Intentionally empty: every variant carries its stock row from the
     * moment it is created (generation-first lifecycle), so the Catalog
     * seeder already stocks the seeded catalog. Fabricating extra stock
     * rows for random variant ids would only collide with real ones —
     * tests build bespoke stock states through the factory's named
     * constructor instead.
     */
    public function run(): void
    {
        //
    }
}
