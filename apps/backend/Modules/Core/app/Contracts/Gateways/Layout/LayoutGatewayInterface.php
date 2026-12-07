<?php

namespace Modules\Core\Contracts\Gateways\Layout;

/**
 * Layout storage contract (plan §6.2), implemented by the Builder
 * module. save/delete/deleteAll require an open transaction.
 */
interface LayoutGatewayInterface
{
    /** Null when the layout was never saved. */
    public function find(LayoutTarget $target): ?LayoutDocument;

    /** Whether the owner has any saved document, in any language (theme-composition adoption check). */
    public function hasAny(LayoutOwner $owner): bool;

    /** Validates, replaces, increments. Throws on a stale revision. */
    public function save(LayoutTarget $target, LayoutDocument $document, int $expectedRevision): LayoutDocument;

    /** Idempotent. */
    public function delete(LayoutTarget $target): void;

    /** Every language of a page owner. Idempotent. */
    public function deleteAll(LayoutOwner $owner): void;

    /**
     * Every media id referenced by the owner's layouts, from the manifests.
     *
     * @return list<int>
     */
    public function mediaReferences(LayoutOwner $owner): array;
}
