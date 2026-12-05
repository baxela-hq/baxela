<?php

namespace Modules\Builder\Tests\Feature;

use Modules\Auth\Models\Permission;
use Modules\Auth\Models\User;
use Modules\Auth\Schemas\GuardsEnum;
use Modules\Builder\Bindings\BindingResolver;
use Modules\Builder\Gateways\LayoutGateway;
use Modules\Builder\Layout\DocumentValidator;
use Modules\Builder\Layout\LayoutMediaReferences;
use Modules\Catalog\Models\Product;
use Modules\Catalog\Models\ProductTranslation;
use Modules\Catalog\Models\Variant;
use Modules\Catalog\Schemas\Product\ProductStatusEnum;
use Modules\Core\Contracts\Gateways\Catalog\CatalogGatewayInterface;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Media\Models\Media;
use Modules\Media\Support\MediaGenerationRegistry;
use Modules\Media\Support\MediaObjectKey;
use stdClass;
use Tests\TestCase;

trait HelperTrait
{
    public function baseUrl(string $endpoint): string
    {
        return 'api/v1/builder'.$endpoint;
    }

    public function superAdminUser(): User
    {
        return User::factory()->superAdmin()->create();
    }

    public function contractPath(string $relative): string
    {
        return base_path('../../contracts/'.$relative);
    }

    /** Fixture file decoded with objects kept (stdClass trees). */
    public function contractFixture(string $relative): mixed
    {
        return json_decode((string) file_get_contents($this->contractPath($relative)), false, 512, JSON_THROW_ON_ERROR);
    }

    public function identityProbeManifest(): array
    {
        return json_decode((string) file_get_contents($this->contractPath('fixtures/documents/manifests/identity-probe.json')), true, 512, JSON_THROW_ON_ERROR);
    }

    public function documentWithProbe(): DocumentValidator
    {
        $probe = $this->identityProbeManifest();

        return app(DocumentValidator::class)->withExtraManifests(['identity-probe' => $probe]);
    }

    public function mediaReferencesWithProbe(): LayoutMediaReferences
    {
        $probe = $this->identityProbeManifest();

        return app(LayoutMediaReferences::class)->withManifests(['identity-probe' => $probe]);
    }

    public function probeGateway(): LayoutGateway
    {
        return new LayoutGateway(
            $this->documentWithProbe(),
            $this->mediaReferencesWithProbe(),
            app(CatalogGatewayInterface::class),
            app(ContentGatewayInterface::class),
        );
    }

    /** @return array<string, mixed> */
    public function grantBuilderPermission(User $user, string $permission): void
    {
        $user->givePermissionTo(Permission::query()->firstOrCreate([
            'name' => $permission,
            'guard_name' => GuardsEnum::WEB->value,
        ]));
    }

    public function templatePayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Promo',
            'status' => 'published',
            'thumbnail_media_id' => null,
            'revision' => null,
            'layout' => ['version' => 1, 'blocks' => [
                ['id' => 'h1', 'type' => 'hero', 'schemaVersion' => 1, 'props' => ['heading' => 'Hi']],
            ]],
        ], $overrides);
    }

    public function generationMedia(): int
    {
        $path = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
        $media = Media::factory()->create(['path' => $path, 'user_id' => auth()->id() ?? 1]);
        app(MediaGenerationRegistry::class)->insertEligible($path);

        return (int) $media->getKey();
    }

    public function retiredMedia(): int
    {
        $path = MediaObjectKey::build(1, hash('sha256', uniqid('', true)), 'jpg');
        $media = Media::factory()->create(['path' => $path, 'user_id' => auth()->id() ?? 1]);
        $registry = app(MediaGenerationRegistry::class);
        $registry->insertEligible($path);
        $registry->retire($path);

        return (int) $media->getKey();
    }

    public function bindingProductFixture(string $slug): Product
    {
        $product = Product::factory()->create([
            'status' => ProductStatusEnum::IN_STOCK,
            'is_published' => true,
        ]);
        ProductTranslation::query()->create([
            'product_id' => $product->id,
            'language_id' => TestCase::defaultLanguage()->id,
            'title' => 'Product '.$slug,
            'slug' => $slug,
            'content' => 'Content '.$slug,
        ]);
        Variant::factory()->create([
            'product_id' => $product->id,
            'price' => '41.65',
            'compare_price' => '49.00',
            'is_default' => true,
        ]);

        return $product;
    }

    public function stubBindingResolver(array $handlers): BindingResolver
    {
        app()->instance('builder.binding_handlers', $handlers);

        return app(BindingResolver::class);
    }

    /** @return array{provider: string, query: array<string, mixed>} */
    public function stubBindingSource(array $query = ['limit' => 1]): array
    {
        return ['provider' => 'test.stub', 'query' => $query];
    }

    public function probeDocument(string $propsJson): LayoutDocument
    {
        return LayoutDocument::fromJson('{"version":1,"blocks":[{"id":"probe1","type":"identity-probe","schemaVersion":1,"props":'.$propsJson.'}]}');
    }

    /** Recursive type+order identity for decoded JSON trees (§12 assertJsonIdentical). */
    public function assertJsonIdentical(mixed $expected, mixed $actual, string $path = '$'): void
    {
        if ($expected instanceof stdClass || $actual instanceof stdClass) {
            expect($actual)->toBeInstanceOf(stdClass::class);
            expect(array_keys(get_object_vars($actual)))->toBe(array_keys(get_object_vars($expected)));
            foreach (get_object_vars($expected) as $key => $value) {
                $this->assertJsonIdentical($value, get_object_vars($actual)[$key], $path.'.'.$key);
            }

            return;
        }
        if (is_array($expected) || is_array($actual)) {
            expect($actual)->toBeArray();
            expect(array_is_list($actual))->toBeTrue();
            expect(count($actual))->toBe(count($expected));
            foreach ($expected as $i => $value) {
                $this->assertJsonIdentical($value, $actual[$i], $path.'['.$i.']');
            }

            return;
        }
        expect(gettype($actual))->toBe(gettype($expected));
        expect($actual)->toBe($expected);
    }
}
