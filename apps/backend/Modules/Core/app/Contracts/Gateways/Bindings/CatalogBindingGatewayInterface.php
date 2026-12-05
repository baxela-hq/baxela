<?php

namespace Modules\Core\Contracts\Gateways\Bindings;

/**
 * Catalog binding data (plan §6.4): each method takes a validated
 * query array and a locale, runs inside the resolver's transaction
 * (opens none of its own) and returns plain arrays in the wire types
 * of plan §3.4.
 */
interface CatalogBindingGatewayInterface
{
    /**
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    public function listProductsForBinding(array $query, string $locale): array;

    /**
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    public function listCategoriesForBinding(array $query, string $locale): array;

    /**
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    public function listBrandsForBinding(array $query, string $locale): array;
}
