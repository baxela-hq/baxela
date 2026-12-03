<?php

namespace Modules\Cart\Database\Seeders;

use Illuminate\Database\Seeder;
use Modules\Cart\Models\Cart;
use Modules\Cart\Models\CartItem;
use Modules\Cart\Schemas\Cart\CartSchema;
use Modules\Cart\Schemas\CartItem\CartItemSchema;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

class CartDatabaseSeeder extends Seeder
{
    use SeedsDefaultTenant;

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->inDefaultTenant(function (): void {

            // $this->call([]);

            $cart = Cart::factory()->create();

            $items = CartItem::factory()->count(10)->create([CartItemSchema::CART_ID => $cart->{CartSchema::ID}]);
        });
    }
}
