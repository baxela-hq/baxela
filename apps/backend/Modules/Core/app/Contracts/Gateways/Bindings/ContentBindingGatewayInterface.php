<?php

namespace Modules\Core\Contracts\Gateways\Bindings;

/**
 * Content binding data (plan §6.4). See CatalogBindingGatewayInterface
 * for the transaction and return-shape rules.
 */
interface ContentBindingGatewayInterface
{
    /**
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    public function listPostsForBinding(array $query, string $locale): array;
}
