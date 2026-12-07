<?php

namespace Modules\Carousel\Gateways;

use Illuminate\Http\Request;
use Modules\Carousel\Actions\Public\Carousel\ListCarouselAction;
use Modules\Carousel\Models\Carousel;
use Modules\Carousel\Transformers\Public\Carousel\CarouselResource;
use Modules\Carousel\Transformers\Public\CarouselSlide\CarouselSlideResource;
use Modules\Core\Contracts\Gateways\Bindings\CarouselBindingGatewayInterface;

/**
 * Carousel binding data for the editor endpoint (theme composition):
 * calls the public list action with the binding's slug filter (the full
 * scope, slides capped to the provider contract) and the locale as
 * Accept-Language, and returns plain arrays in the carousel.slides wire
 * type. The slides collection is mapped explicitly — the HTTP path
 * serializes it, the direct gateway call does not. Opens no transaction
 * of its own.
 */
class CarouselBindingGateway implements CarouselBindingGatewayInterface
{
    public function listCarouselsForBinding(array $query, string $locale): array
    {
        $request = Request::create('/api/v1/carousel/public/carousels', 'GET', [
            'filter' => ['slug' => (string) $query['slug']],
        ]);
        $request->headers->set('Accept-Language', $locale);

        $carousels = app(ListCarouselAction::class)->handle($request);

        return collect($carousels)
            ->map(fn (Carousel $carousel): array => $this->carouselArray($carousel, $request))
            ->all();
    }

    /** @return array<string, mixed> */
    private function carouselArray(Carousel $carousel, Request $request): array
    {
        $data = (new CarouselResource($carousel))->toArray($request);
        $data['slides'] = collect($data['slides'] ?? [])
            ->map(fn ($slide): array => (new CarouselSlideResource($slide->resource ?? $slide))->toArray($request))
            ->all();

        return $data;
    }
}
