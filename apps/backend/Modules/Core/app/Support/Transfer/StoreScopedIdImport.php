<?php

namespace Modules\Core\Support\Transfer;

use Modules\Core\Contracts\Gateways\Catalog\CatalogGatewayInterface;
use Modules\Core\Contracts\Gateways\Content\ContentGatewayInterface;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Media\MediaGatewayInterface;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportOptions;
use Modules\Core\Contracts\Gateways\Transfer\DTOs\ImportResult;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use stdClass;

/**
 * Store-scoped id resolution for layout imports (plan §7.4, F48/F59).
 *
 * A raw number from an exported layout is admitted only when ALL
 * three conditions hold: the file's signature verified under this
 * installation's own key (`provenanceVerified`, set by the runner),
 * the file is identified (the runner narrowed `identified` by store:
 * a same-installation file naming another store is already
 * unidentified), and the file names THIS installation. The order
 * matters: `provenanceVerified` is checked first and short-circuits,
 * so an installation with no identity row never reaches `current()`
 * and creates nothing on import (K7).
 *
 * Any other file runs the standard resolver with both raw switches
 * off (a copy of the options; the source namespace is preserved so
 * recorded mappings still resolve — the mapping tier needs no
 * signature). The request flag `allow_raw_ids=true` therefore never
 * reaches the raw tier for a layout.
 *
 * Policies per kind (§7.4): media nulls with a warning, binding
 * category/brand ids and post-category slugs fail the row.
 */
final class StoreScopedIdImport
{
    public function __construct(
        private CrossModuleResolver $resolver,
        private InstallationIdentity $installation,
        private MediaGatewayInterface $mediaGateway,
        private CatalogGatewayInterface $catalogGateway,
        private ContentGatewayInterface $contentGateway,
    ) {}

    public function rawNumberAdmitted(ImportOptions $options): bool
    {
        return $options->provenanceVerified
            && $options->identified
            && $options->sourceInstallation === $this->installation->current();
    }

    /**
     * The options the standard resolver sees: unchanged when raw
     * numbers are admitted, both raw switches off otherwise (the
     * source namespace is kept for the mapping tier).
     */
    public function resolverOptions(ImportOptions $options): ImportOptions
    {
        if ($this->rawNumberAdmitted($options)) {
            return $options;
        }

        return new ImportOptions(
            $options->strategy,
            $options->dryRun,
            $options->sourceInstallation,
            false,
            false,
            $options->provenanceVerified,
        );
    }

    /**
     * Resolve one media reference. Media has no natural key and no
     * importer ever records a mapping, so in practice only the raw
     * tier (admitted files) or the null-out applies.
     */
    public function resolveMedia(ImportOptions $options, int $sourceId): CrossModuleResolution
    {
        return $this->resolver->resolve(
            $this->resolverOptions($options),
            'media',
            'media',
            $sourceId,
            null,
            fn (int $id): bool => $this->mediaGateway->findById($id) !== null,
            true,
        );
    }

    /**
     * Resolve a catalog category/brand id from a binding query.
     * The Catalog importer records remaps for both entities (verified
     * at A4 start), so the mapping tier is real; the raw tier decides
     * when the ledger is empty.
     */
    public function resolveCatalog(ImportOptions $options, string $entity, int $sourceId): CrossModuleResolution
    {
        $exists = $entity === 'categories'
            ? fn (int $id): bool => $this->catalogGateway->categoryExists($id)
            : fn (int $id): bool => $this->catalogGateway->brandExists($id);

        return $this->resolver->resolve(
            $this->resolverOptions($options),
            'catalog',
            $entity,
            $sourceId,
            null,
            $exists,
            false,
        );
    }

    /**
     * Resolve every store-scoped id inside a decoded layout tree, in
     * place: media ids (nulled with a warning when unresolved),
     * binding `category_id`/`brand_id` (row failure), and binding
     * `category_slug` (existence probe; row failure). Returns the
     * row-failure code (`layout_invalid:binding_ref:...`) or null.
     * The tree is the stdClass form `LayoutDocument` keeps, so `{}`
     * and `[]` stay distinct (F70).
     */
    public function resolveLayoutTree(LayoutDocument $document, ImportOptions $options, ImportResult $result): ?string
    {
        try {
            $this->walk($document->root, $options, $result);
        } catch (BindingRefFailure $failure) {
            return $failure->failureCode;
        }

        return null;
    }

    /**
     * Returns the (possibly replaced) value: image objects resolve
     * to themselves with a local media_id or to null; containers
     * recurse and are rebuilt so array-held replacements stick.
     */
    private function walk(mixed $value, ImportOptions $options, ImportResult $result): mixed
    {
        if (is_array($value)) {
            $out = [];
            foreach ($value as $index => $item) {
                $out[$index] = $this->walk($item, $options, $result);
            }

            return $out;
        }

        if ($value instanceof stdClass) {
            if ($this->isImageObject($value)) {
                return $this->resolveImageObject($value, $options, $result);
            }

            $this->resolveBindingObject($value, $options);

            foreach (get_object_vars($value) as $key => $item) {
                $value->{$key} = $this->walk($item, $options, $result);
            }

            return $value;
        }

        return $value;
    }

    /**
     * Map a validator failure onto the import row code (§7.4):
     * `layout.unknown_block_type:X` → `layout_invalid:unknown_block_type:X`,
     * `layout.unknown_schema:X@n` → `layout_invalid:unsupported_schema:X@n`.
     */
    public static function rowFailureCode(InvalidLayoutException $e): string
    {
        $code = $e->codes[0] ?? 'layout.unknown';
        $rest = str_starts_with($code, 'layout.') ? substr($code, 7) : $code;
        if (str_starts_with($rest, 'unknown_schema:')) {
            $rest = 'unsupported_schema:'.substr($rest, strlen('unknown_schema:'));
        }

        return 'layout_invalid:'.$rest;
    }

    /**
     * Null every image whose media id is in $removeIds (introduced by
     * this import but no longer lockable/existing at write time —
     * the §7.4 race between resolution and locking), warning
     * `unknown_media:{id}` once per id.
     *
     * @param  list<int>  $removeIds
     */
    public function nullMediaIds(LayoutDocument $document, array $removeIds, ImportResult $result): void
    {
        if ($removeIds === []) {
            return;
        }
        $remove = array_fill_keys($removeIds, true);
        $this->prunedWarned = [];
        $this->pruneWalk($document->root, $remove, $result);
    }

    /** @var array<int, true> media ids already warned about in this prune pass */
    private array $prunedWarned = [];

    /**
     * @param  array<int, bool>  $remove
     */
    private function pruneWalk(mixed $value, array $remove, ImportResult $result): mixed
    {
        if (is_array($value)) {
            $out = [];
            foreach ($value as $index => $item) {
                $out[$index] = $this->pruneWalk($item, $remove, $result);
            }

            return $out;
        }

        if ($value instanceof stdClass) {
            if ($this->isImageObject($value) && isset($remove[$value->media_id])) {
                if (! isset($this->prunedWarned[$value->media_id])) {
                    $this->prunedWarned[$value->media_id] = true;
                    $result->warn('unknown_media:'.$value->media_id);
                }

                return null;
            }

            foreach (get_object_vars($value) as $key => $item) {
                $value->{$key} = $this->pruneWalk($item, $remove, $result);
            }

            return $value;
        }

        return $value;
    }

    private function isImageObject(stdClass $value): bool
    {
        return property_exists($value, 'media_id')
            && property_exists($value, 'alt')
            && is_int($value->media_id);
    }

    /**
     * Resolve one image-shaped object: on success its media_id is the
     * local id; on null-out the whole field becomes null (the field
     * is optional wherever images appear) with the resolver warning.
     */
    private function resolveImageObject(stdClass $value, ImportOptions $options, ImportResult $result): ?stdClass
    {
        if (! $this->isImageObject($value)) {
            return $value;
        }

        $resolution = $this->resolveMedia($options, $value->media_id);
        if ($resolution->warning !== null) {
            $result->warn($resolution->warning);
        }

        if ($resolution->failed() || $resolution->localId === null) {
            return null;
        }

        $value->media_id = $resolution->localId;

        return $value;
    }

    /**
     * Resolve a binding query object (`{provider, query}`): category
     * and brand ids through the catalog resolver, the post-category
     * slug through its existence probe. Any unresolved reference
     * fails the row — nulling a binding id would silently widen or
     * break the query (§7.4).
     *
     * @throws BindingRefFailure with the row-failure code
     */
    private function resolveBindingObject(stdClass $value, ImportOptions $options): void
    {
        $provider = $value->provider ?? null;
        $query = $value->query ?? null;
        if (! is_string($provider) || ! $query instanceof stdClass) {
            return;
        }

        foreach (['category_id' => 'categories', 'brand_id' => 'brands'] as $key => $entity) {
            $sourceId = $query->{$key} ?? null;
            if ($sourceId === null) {
                continue;
            }
            if (! is_int($sourceId)) {
                continue; // the document validator judges the shape
            }
            $resolution = $this->resolveCatalog($options, $entity, $sourceId);
            if ($resolution->failed() || $resolution->localId === null) {
                throw new BindingRefFailure("layout_invalid:binding_ref:{$provider}:{$sourceId}");
            }
            $query->{$key} = $resolution->localId;
        }

        $slug = $query->category_slug ?? null;
        if (is_string($slug) && $slug !== '' && ! $this->contentGateway->postCategorySlugExists($slug)) {
            throw new BindingRefFailure("layout_invalid:binding_ref:content.posts:{$slug}");
        }
    }
}

/**
 * Internal control flow for `StoreScopedIdImport::resolveLayoutTree()`:
 * carries the row-failure code out of the recursive walk.
 *
 * @internal
 */
final class BindingRefFailure extends \RuntimeException
{
    public function __construct(public readonly string $failureCode)
    {
        parent::__construct($failureCode);
    }
}
