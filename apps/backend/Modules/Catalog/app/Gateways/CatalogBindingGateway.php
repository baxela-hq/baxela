<?php

namespace Modules\Catalog\Gateways;

use DateTimeInterface;
use Illuminate\Http\Request;
use InvalidArgumentException;
use Modules\Catalog\Actions\Public\Brand\ListBrandAction;
use Modules\Catalog\Actions\Public\Category\ListCategoryAction;
use Modules\Catalog\Actions\Public\Product\ListProductAction;
use Modules\Catalog\Transformers\Public\Brand\BrandResource;
use Modules\Catalog\Transformers\Public\Category\CategoryResource;
use Modules\Catalog\Transformers\Public\Product\ListProductResource;
use Modules\Core\Contracts\Gateways\Bindings\CatalogBindingGatewayInterface;
use Modules\Core\Support\Money;
use stdClass;

/**
 * Binding data for the editor endpoint (plan §6.4): calls the public
 * list actions with the locale as Accept-Language and returns plain
 * arrays in the wire types of §3.4 — decimal columns become
 * two-digit strings on both engines, timestamps keep the resources'
 * ISO form. Opens no transaction of its own.
 */
class CatalogBindingGateway implements CatalogBindingGatewayInterface
{
    public function listProductsForBinding(array $query, string $locale): array
    {
        $params = ['per_page' => (int) $query['limit']];
        match ((string) ($query['pick'] ?? '')) {
            'featured' => $params['featured'] = true,
            'latest' => $params['sort'] = '-created_at',
            'category' => $params['filter'] = ['categories.id' => (int) $query['category_id']],
            'brand' => $params['filter'] = ['brand.id' => (int) $query['brand_id']],
            default => null,
        };

        $request = $this->request('/api/v1/catalog/public/products', $params, $locale);
        $paginator = app(ListProductAction::class)->handle($request);

        return collect($paginator->items())
            ->map(fn ($product): array => $this->normalizeProduct(
                (new ListProductResource($product))->toArray($request)
            ))
            ->all();
    }

    public function listCategoriesForBinding(array $query, string $locale): array
    {
        $params = ['per_page' => (int) $query['limit']];
        if (! empty($query['featured'])) {
            $params['featured'] = true;
        }
        $request = $this->request('/api/v1/catalog/public/categories', $params, $locale);
        $paginator = app(ListCategoryAction::class)->handle($request);

        return collect($paginator->items())
            ->map(fn ($category): array => (new CategoryResource($category))->toArray($request))
            ->all();
    }

    public function listBrandsForBinding(array $query, string $locale): array
    {
        $params = ['per_page' => (int) $query['limit']];
        if (! empty($query['featured'])) {
            $params['featured'] = true;
        }
        $request = $this->request('/api/v1/catalog/public/brands', $params, $locale);
        $paginator = app(ListBrandAction::class)->handle($request);

        return collect($paginator->items())
            ->map(fn ($brand): array => (new BrandResource($brand))->toArray($request))
            ->all();
    }

    /** @param array<string, mixed> $params */
    private function request(string $path, array $params, string $locale): Request
    {
        $request = Request::create($path, 'GET', $params);
        $request->headers->set('Accept-Language', $locale);

        return $request;
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function normalizeProduct(array $item): array
    {
        $item['price'] = self::decimal($item['price'] ?? null);
        $item['compare_price'] = self::decimal($item['compare_price'] ?? null);
        $item['rating_avg'] = self::decimal($item['rating_avg'] ?? null);
        $item['created_at'] = self::timestamp($item['created_at'] ?? null);

        if (($item['promotion'] ?? null) !== null) {
            $item['promotion']['value'] = self::decimal($item['promotion']['value'] ?? null);
            $item['promotion']['ends_at'] = self::timestamp($item['promotion']['ends_at'] ?? null);
        }

        $variants = $item['image_variants'] ?? null;
        if ($variants instanceof stdClass) {
            $normalized = [];
            foreach (get_object_vars($variants) as $name => $variant) {
                $normalized[$name] = [
                    'url' => (string) ($variant['url'] ?? ''),
                    'width' => (int) ($variant['width'] ?? 0),
                    'height' => (int) ($variant['height'] ?? 0),
                ];
            }
            $item['image_variants'] = (object) $normalized;
        }

        return $item;
    }

    private static function decimal(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        try {
            return Money::toDecimal(Money::fromDecimal((string) $value));
        } catch (InvalidArgumentException) {
            return '0.00';
        }
    }

    private static function timestamp(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        if ($value instanceof DateTimeInterface) {
            return (new \DateTimeImmutable($value))->format('Y-m-d\TH:i:s.u\Z');
        }

        return (string) $value;
    }
}
