<?php

namespace Modules\Builder\Console\Commands;

use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Models\CarouselSlide;
use Modules\Catalog\Models\Brand;
use Modules\Catalog\Models\Category;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Models\Variant;
use Modules\Content\Models\Post;
use Modules\Content\Models\PostCategory;
use Modules\Core\Contracts\Gateways\Bindings\CarouselBindingGatewayInterface;
use Modules\Core\Contracts\Gateways\Bindings\CatalogBindingGatewayInterface;
use Modules\Core\Contracts\Gateways\Bindings\ContentBindingGatewayInterface;
use Modules\Core\Contracts\Gateways\Bindings\MenuBindingGatewayInterface;
use Modules\Core\Models\Language;
use Modules\Core\Support\Tenancy\TenantContext;
use Modules\Discount\Models\Promotion;
use Modules\Media\Models\Media;
use Modules\Media\Support\MediaObjectKey;
use Modules\Menu\Models\Menu;
use Modules\Menu\Models\MenuLink;

/**
 * Regenerates contracts/fixtures/responses/*.json from the real
 * binding gateways (plan §12): canonical rows are created inside one
 * transaction, rendered through the actual provider paths with a
 * frozen clock, written out, and rolled back — the database is left
 * exactly as it was. Run it ONCE against a freshly migrated database:
 * PostgreSQL sequences advance even for rolled-back inserts, so a
 * second run on the same database drifts the ids in the output.
 * Local/testing environments only.
 */
class GenerateBindingFixturesCommand extends Command
{
    protected $signature = 'builder:generate-binding-fixtures {--output-dir=}';

    protected $description = 'Regenerate binding golden-response fixtures from the live gateways';

    public function handle(
        CatalogBindingGatewayInterface $catalog,
        ContentBindingGatewayInterface $content,
        MenuBindingGatewayInterface $menu,
        CarouselBindingGatewayInterface $carousel,
    ): int {
        if (! in_array(app()->environment(), ['local', 'testing'], true)) {
            $this->error('Binding fixtures are generated only in local/testing environments.');

            return self::FAILURE;
        }

        Carbon::setTestNow(Carbon::parse('2026-11-02 09:30:00'));
        config(['filesystems.disks.public.url' => 'https://cdn.example.com/storage']);
        app(TenantContext::class)->forTenant(1);

        try {
            DB::beginTransaction();

            [$product, $category, $brand, $post, $headerMenu, $heroCarousel] = $this->seedCanonicalRows();

            $goldens = [
                'catalog.products.json' => $this->findItem(
                    $catalog->listProductsForBinding(['pick' => 'latest', 'category_id' => null, 'brand_id' => null, 'limit' => 24], 'en'),
                    (int) $product->getKey()
                ),
                'catalog.categories.json' => $this->findItem(
                    $catalog->listCategoriesForBinding(['featured' => false, 'limit' => 24], 'en'),
                    (int) $category->getKey()
                ),
                'catalog.brands.json' => $this->findItem(
                    $catalog->listBrandsForBinding(['featured' => false, 'limit' => 24], 'en'),
                    (int) $brand->getKey()
                ),
                'content.posts.json' => $this->findItem(
                    $content->listPostsForBinding(['featured' => false, 'category_slug' => null, 'limit' => 24], 'en'),
                    (int) $post->getKey()
                ),
                'navigation.menu.json' => $this->findItem(
                    $menu->listMenusForBinding(['location' => 'header'], 'en'),
                    (int) $headerMenu->getKey()
                ),
                'carousel.slides.json' => $this->findItem(
                    $carousel->listCarouselsForBinding(['slug' => 'home-hero'], 'en'),
                    (int) $heroCarousel->getKey()
                ),
            ];

            $outputDir = (string) ($this->option('output-dir') ?: SyncManifestsCommand::contractsPath().'/fixtures/responses');
            foreach ($goldens as $file => $item) {
                $path = $outputDir.'/'.$file;
                $json = json_encode($item, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";
                if (file_put_contents($path, $json) === false) {
                    $this->error("Cannot write {$path}");

                    return self::FAILURE;
                }
                $this->info("Wrote {$file}");
            }

            DB::rollBack();
        } finally {
            Carbon::setTestNow(null);
        }

        return self::SUCCESS;
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @return array<string, mixed>
     */
    private function findItem(array $items, int $id): array
    {
        foreach ($items as $item) {
            if ((int) ($item['id'] ?? 0) === $id) {
                return $item;
            }
        }

        throw new \RuntimeException("Golden source id {$id} was not rendered by its gateway.");
    }

    /** @return array{0: Product, 1: Category, 2: Brand, 3: Post, 4: Menu, 5: Carousel} */
    private function seedCanonicalRows(): array
    {
        $language = Language::query()->firstOrCreate(
            ['code' => 'en'],
            ['locale' => 'en', 'name' => 'English', 'code3' => 'eng', 'is_default' => true, 'is_active' => true]
        );
        $languageId = (int) $language->getKey();

        $hash = str_repeat('ab', 32);
        $mediaPath = MediaObjectKey::build(1, $hash, 'jpg', '01'.str_repeat('A', 24));
        $media = Media::factory()->create([
            'path' => $mediaPath,
            'extension' => 'jpg',
            'user_id' => 1,
            'metadata' => ['variants' => ['thumb' => [
                'status' => 'completed',
                'path' => 'media/1/ab/thumb-01.jpg',
                'width' => 320,
                'height' => 320,
            ]]],
        ]);

        $category = Category::factory()->create(['position' => 2, 'image_url' => null]);
        $category->translations()->create([
            'language_id' => $languageId,
            'title' => 'Shirts',
            'slug' => 'shirts',
        ]);

        $brand = Brand::factory()->create([
            'position' => 1,
            'image_url' => 'https://cdn.example.com/northwind.png',
        ]);
        $brand->translations()->create([
            'language_id' => $languageId,
            'title' => 'Northwind',
            'slug' => 'northwind',
            'description' => null,
        ]);

        $product = Product::factory()->create([
            'status' => 'in_stock',
            'is_published' => true,
            'brand_id' => $brand->getKey(),
        ]);
        ProductTranslation::query()->create([
            'product_id' => $product->getKey(),
            'language_id' => $languageId,
            'title' => 'Linen shirt',
            'slug' => 'linen-shirt',
            'content' => 'Relaxed fit.',
            'description' => 'Relaxed fit.',
        ]);
        Variant::factory()->create([
            'product_id' => $product->getKey(),
            'price' => '49.00',
            'compare_price' => null,
            'is_default' => true,
        ]);
        $product->images()->create([
            'media_id' => $media->getKey(),
            'url' => 'https://cdn.example.com/'.$mediaPath,
            'position' => 0,
        ]);
        $product->timestamps = false;
        $product->forceFill(['created_at' => '2026-11-02 09:30:00'])->save();

        $promotion = Promotion::factory()->create([
            'scope' => 'specific',
            'type' => 'percent',
            'value' => 15,
            'starts_at' => '2026-11-01 00:00:00',
            'ends_at' => '2026-12-31 23:59:59',
            'is_active' => true,
        ]);
        $promotion->syncScope([(int) $product->getKey()], []);

        $postCategory = PostCategory::factory()->create(['position' => 1]);
        $postCategory->translations()->create([
            'language_id' => $languageId,
            'title' => 'Guides',
            'slug' => 'guides',
            'description' => null,
        ]);

        $post = Post::factory()->create([
            'status' => 'published',
            'published_at' => '2026-10-20 08:00:00',
            'image_media_id' => $media->getKey(),
            'image_url' => null,
        ]);
        $post->translations()->create([
            'language_id' => $languageId,
            'title' => 'How linen is made',
            'slug' => 'how-linen-is-made',
            'content' => '<p>Guide body</p>',
            'description' => 'A short guide.',
        ]);
        $post->categories()->attach($postCategory->getKey());
        $post->timestamps = false;
        $post->forceFill([
            'created_at' => '2026-10-19 15:12:00',
            'updated_at' => '2026-10-20 07:55:00',
        ])->save();

        $headerMenu = Menu::factory()->create([
            'location' => 'header',
            'is_active' => true,
        ]);
        $headerMenu->translations()->create([
            'language_id' => $languageId,
            'title' => 'Main navigation',
        ]);
        $homeLink = MenuLink::factory()->create([
            'menu_id' => $headerMenu->getKey(),
            'parent_id' => null,
            'position' => 1,
            'url' => '/',
            'target' => '_self',
        ]);
        $homeLink->translations()->create([
            'language_id' => $languageId,
            'title' => 'Home',
        ]);
        $catalogLink = MenuLink::factory()->create([
            'menu_id' => $headerMenu->getKey(),
            'parent_id' => null,
            'position' => 2,
            'url' => '/products',
            'target' => '_self',
        ]);
        $catalogLink->translations()->create([
            'language_id' => $languageId,
            'title' => 'Catalog',
        ]);
        $newArrivalsLink = MenuLink::factory()->create([
            'menu_id' => $headerMenu->getKey(),
            'parent_id' => $catalogLink->getKey(),
            'position' => 1,
            'url' => '/products?sort=new',
            'target' => '_blank',
        ]);
        $newArrivalsLink->translations()->create([
            'language_id' => $languageId,
            'title' => 'New arrivals',
        ]);

        $heroCarousel = Carousel::factory()->create([
            'slug' => 'home-hero',
            'is_active' => true,
        ]);
        $heroCarousel->translations()->create([
            'language_id' => $languageId,
            'title' => 'Home hero',
        ]);
        $heroSlide = CarouselSlide::factory()->create([
            'carousel_id' => $heroCarousel->getKey(),
            'position' => 1,
            'is_active' => true,
            'image_media_id' => $media->getKey(),
            'image_url' => 'carousel/slides/home-hero-01.jpg',
            'url' => '/campaign',
            'target' => '_self',
        ]);
        $heroSlide->translations()->create([
            'language_id' => $languageId,
            'title' => 'Winter campaign',
            'description' => 'Up to 40% off selected lines.',
            'button_text' => 'Shop now',
            'alt_text' => 'Winter campaign banner',
        ]);

        return [$product->refresh(), $category, $brand, $post->refresh(), $headerMenu->refresh(), $heroCarousel->refresh()];
    }
}
