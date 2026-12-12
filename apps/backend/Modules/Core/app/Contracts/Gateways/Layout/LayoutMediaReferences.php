<?php

namespace Modules\Core\Contracts\Gateways\Layout;

use stdClass;

/**
 * Manifest-driven media extraction (plan §3.6): only fields declared
 * `image` are references, including inside array/object fields.
 */
class LayoutMediaReferences
{
    /** @var array<string, array<string, mixed>> */
    private array $blockManifests;

    /** @param array<string, array<string, mixed>>|null $blockManifests */
    public function __construct(?array $blockManifests = null)
    {
        $this->blockManifests = $blockManifests ?? (require module_path('Builder', 'block-manifests.php'));
    }

    /** @param array<string, array<string, mixed>> $manifests */
    public function withManifests(array $manifests): self
    {
        $clone = clone $this;
        $clone->blockManifests = array_merge($this->blockManifests, $manifests);

        return $clone;
    }

    /** @return list<int> */
    public function extract(?LayoutDocument $document): array
    {
        if ($document === null) {
            return [];
        }

        $ids = [];
        foreach ($document->blocks() as $block) {
            $this->collectFromBlock($block->type, $block->schemaVersion, $block->props, $ids);
        }

        $ids = array_values(array_unique($ids));
        sort($ids);

        return $ids;
    }

    /**
     * @param  list<int>  $ids
     */
    private function collectFromBlock(string $type, int $schemaVersion, stdClass $props, array &$ids): void
    {
        $manifest = $this->blockManifests[$type] ?? null;
        if ($manifest === null) {
            return;
        }

        $schema = $this->schemaFor($manifest, $schemaVersion) ?? ($manifest['schemas'][0] ?? null);
        if (is_array($schema)) {
            /** @var array<string, mixed> $fields */
            $fields = $schema['fields'] ?? [];
            $vars = get_object_vars($props);
            foreach ($fields as $name => $spec) {
                if (is_array($spec) && array_key_exists($name, $vars)) {
                    $this->collect($spec, $vars[$name], $ids);
                }
            }
        }

        // Container children (Phase 4A): nested leaves carry their own
        // image fields — recurse with each child's own manifest.
        if (! empty($manifest['container']) && isset($props->children) && is_array($props->children)) {
            foreach ($props->children as $child) {
                if ($child instanceof stdClass && isset($child->type, $child->props, $child->schemaVersion)
                    && is_string($child->type) && $child->props instanceof stdClass) {
                    $this->collectFromBlock(
                        $child->type,
                        is_int($child->schemaVersion) ? $child->schemaVersion : 0,
                        $child->props,
                        $ids,
                    );
                }
            }
        }
    }

    /**
     * @param  array<string, mixed>  $spec
     * @param  list<int>  $ids
     */
    private function collect(array $spec, mixed $value, array &$ids): void
    {
        $kind = (string) ($spec['kind'] ?? '');
        if ($value === null) {
            return;
        }

        if ($kind === 'image' && $value instanceof stdClass) {
            $mediaId = $value->media_id ?? null;
            if (is_int($mediaId)) {
                $ids[] = $mediaId;
            } elseif (is_float($mediaId) && floor($mediaId) === $mediaId) {
                $ids[] = (int) $mediaId;
            }

            return;
        }

        if ($kind === 'array' && is_array($value) && isset($spec['items']) && is_array($spec['items'])) {
            foreach ($value as $item) {
                $this->collect($spec['items'], $item, $ids);
            }

            return;
        }

        if ($kind === 'object' && $value instanceof stdClass && isset($spec['fields']) && is_array($spec['fields'])) {
            $vars = get_object_vars($value);
            foreach ($spec['fields'] as $name => $subSpec) {
                if (is_array($subSpec) && array_key_exists($name, $vars)) {
                    $this->collect($subSpec, $vars[$name], $ids);
                }
            }
        }
    }

    /**
     * @param  array<string, mixed>  $manifest
     * @return array<string, mixed>|null
     */
    private function schemaFor(array $manifest, int $version): ?array
    {
        foreach ($manifest['schemas'] ?? [] as $schema) {
            if (is_array($schema) && (int) ($schema['version'] ?? 0) === $version) {
                return $schema;
            }
        }

        return null;
    }
}
