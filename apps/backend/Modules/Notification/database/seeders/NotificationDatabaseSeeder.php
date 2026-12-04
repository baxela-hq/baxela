<?php

namespace Modules\Notification\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Notification\Models\Notification;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

class NotificationDatabaseSeeder extends Seeder
{
    use SeedsDefaultTenant;

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->inDefaultTenant(function (): void {

            // $this->call([]);
            Notification::factory()->count(10)->create();
        });
    }
}
