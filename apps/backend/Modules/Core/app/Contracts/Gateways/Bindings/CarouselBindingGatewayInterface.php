<?php

namespace Modules\Core\Contracts\Gateways\Bindings;

/**
 * Carousel binding data (theme composition): takes a validated query
 * array and a locale, runs inside the resolver's transaction (opens
 * none of its own) and returns plain arrays in the wire types of the
 * carousel.slides contract.
 */
interface CarouselBindingGatewayInterface
{
    /**
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    public function listCarouselsForBinding(array $query, string $locale): array;
}
