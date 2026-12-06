<?php

namespace Modules\Content\Gateways;

use DateTimeInterface;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Modules\Content\Actions\Public\Post\ListPostsAction;
use Modules\Content\Transformers\Public\Post\PostResource;
use Modules\Core\Contracts\Gateways\Bindings\ContentBindingGatewayInterface;
use stdClass;

/**
 * Binding data for the editor endpoint (plan §6.4). Opens no
 * transaction of its own; the resolver's bounded transaction wraps
 * every query here.
 */
class ContentBindingGateway implements ContentBindingGatewayInterface
{
    public function listPostsForBinding(array $query, string $locale): array
    {
        $params = ['per_page' => (int) $query['limit']];
        if (! empty($query['featured'])) {
            $params['featured'] = true;
        }
        if (($query['category_slug'] ?? null) !== null) {
            $params['category'] = (string) $query['category_slug'];
        }

        $request = Request::create('/api/v1/content/public/posts', 'GET', $params);
        $request->headers->set('Accept-Language', $locale);

        $paginator = app(ListPostsAction::class)->handle($request);

        return collect($paginator->items())
            ->map(fn ($post): array => $this->normalize(
                (new PostResource($post))->toArray($request),
                $request
            ))
            ->all();
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function normalize(array $item, Request $request): array
    {
        foreach (['published_at', 'created_at', 'updated_at'] as $key) {
            $value = $item[$key] ?? null;
            if ($value instanceof DateTimeInterface) {
                $item[$key] = (new \DateTimeImmutable($value))->format('Y-m-d\TH:i:s.u\Z');
            }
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

        if (isset($item['categories']) && is_array($item['categories'])) {
            $item['categories'] = collect($item['categories'])
                ->map(function (mixed $category) use ($request): mixed {
                    if ($category instanceof JsonResource) {
                        return $category->toArray($request);
                    }

                    return $category;
                })
                ->all();
        }

        unset($item['products']);

        return $item;
    }
}
