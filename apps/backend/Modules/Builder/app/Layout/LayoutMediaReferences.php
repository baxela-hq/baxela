<?php

namespace Modules\Builder\Layout;

use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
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
            $manifest = $this->blockManifests[$block->type] ?? null;
            if ($manifest === null) {
                continue;
            }
            $schema = $this->schemaFor($manifest, $block->schemaVersion) ?? ($manifest['schemas'][0] ?? null);
            if (! is_array($schema)) {
                continue;
            }
            /** @var array<string, mixed> $fields */
            $fields = $schema['fields'] ?? [];
            $vars = get_object_vars($block->props);
            foreach ($fields as $name => $spec) {
                if (is_array($spec) && array_key_exists($name, $vars)) {
                    $this->collect($spec, $vars[$name], $ids);
                }
            }
        }

        $ids = array_values(array_unique($ids));
        sort($ids);

        return $ids;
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
