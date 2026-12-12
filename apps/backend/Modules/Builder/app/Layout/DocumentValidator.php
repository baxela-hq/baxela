<?php

namespace Modules\Builder\Layout;

use Modules\Core\Contracts\Gateways\Layout\LayoutBlock;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\SitePages\SitePageRegistry;
use stdClass;

/**
 * The complete layout validation contract (plan §3.5), driven by the
 * PHP projection of the canonical block and binding manifests. Pure:
 * existence of media and bound entities is decided elsewhere (§3.6,
 * §3.4 save-time rule), never here.
 */
class DocumentValidator
{
    private const int MAX_SAFE_INTEGER = 9007199254740991;

    private const int MAX_BLOCKS = 300;

    private const int MAX_DOCUMENT_BYTES = 1048576;

    private const int MAX_PROPS_BYTES = 65536;

    private const int MAX_BOUND_SLOTS = 50;

    private const int MAX_BINDING_SOURCES = 12;

    private const int MAX_MEDIA_REFERENCES = 100;

    /** @var list<string> */
    private const array RESERVED_KEYS = ['id', 'puck', 'editMode', 'children'];

    /** @var array<string, array<string, mixed>> */
    private array $blockManifests;

    private BindingQueryValidator $queries;

    private RichTextValidator $richText;

    /**
     * @param  array<string, array<string, mixed>>|null  $blockManifests
     * @param  array<string, array<string, mixed>>|null  $bindingManifests
     */
    public function __construct(
        ?array $blockManifests = null,
        ?array $bindingManifests = null,
        ?BindingQueryValidator $queries = null,
        ?RichTextValidator $richText = null,
    ) {
        $this->blockManifests = $blockManifests ?? (require module_path('Builder', 'block-manifests.php'));
        $this->queries = $queries ?? new BindingQueryValidator($bindingManifests);
        $this->richText = $richText ?? new RichTextValidator;
    }

    /** @param array<string, array<string, mixed>> $manifests merged in by type */
    public function withExtraManifests(array $manifests): self
    {
        $clone = clone $this;
        $clone->blockManifests = array_merge($this->blockManifests, $manifests);

        return $clone;
    }

    /** @return array<string, array<string, mixed>> */
    public function blockManifests(): array
    {
        return $this->blockManifests;
    }

    public function validate(LayoutDocument $document, ?string $pageType = null): void
    {
        $codes = $this->errors($document, $pageType);
        if ($codes !== []) {
            throw InvalidLayoutException::withCodes($codes);
        }
    }

    /** @return list<string> */
    public function errors(LayoutDocument $document, ?string $pageType = null): array
    {
        $root = $document->root;

        if (! $root instanceof stdClass) {
            return ['layout.type'];
        }

        $codes = [];

        if (strlen($document->toJson()) > self::MAX_DOCUMENT_BYTES) {
            $codes[] = 'layout.too_large';
        }

        $version = $root->version ?? null;
        if ($version !== 1 && $version !== 1.0) {
            $codes[] = 'layout.version';
        }

        foreach (get_object_vars($root) as $key => $value) {
            if ($key !== 'version' && $key !== 'blocks') {
                $codes[] = 'layout.blocks';
                break;
            }
        }

        $blocks = $root->blocks ?? null;
        if (! is_array($blocks)) {
            $codes[] = 'layout.blocks';

            return $codes;
        }

        if (count($blocks) > self::MAX_BLOCKS) {
            $codes[] = 'layout.blocks';
        }

        $seenIds = [];
        $boundSlots = 0;
        $sources = [];
        $mediaCount = 0;
        $totalBlocks = 0;

        foreach ($blocks as $block) {
            $this->validateBlock($block, false, $codes, $seenIds, $boundSlots, $sources, $mediaCount, $totalBlocks);
        }

        if ($totalBlocks > self::MAX_BLOCKS && count($blocks) <= self::MAX_BLOCKS) {
            $codes[] = 'layout.blocks';
        }
        if ($boundSlots > self::MAX_BOUND_SLOTS) {
            $codes[] = 'layout.too_many_slots';
        }
        if (count($sources) > self::MAX_BINDING_SOURCES) {
            $codes[] = 'layout.too_many_sources';
        }
        if ($mediaCount > self::MAX_MEDIA_REFERENCES) {
            $codes[] = 'layout.too_many_media';
        }

        $this->validatePageLabelsDocument($blocks, $pageType, $codes);

        return $codes;
    }

    /**
     * One block's validation (Phase 4A container recursion included):
     * root blocks recurse into a container's props.children with the
     * nesting rules (leaves only, no chrome, no page-labels below the
     * root). Emission order mirrors the TS port in block-kit.
     *
     * @param  array<int, string>  $codes
     * @param  array<string, bool>  $seenIds
     * @param  array<string, bool>  $sources
     */
    private function validateBlock(
        mixed $block,
        bool $nested,
        array &$codes,
        array &$seenIds,
        int &$boundSlots,
        array &$sources,
        int &$mediaCount,
        int &$totalBlocks,
    ): void {
        $totalBlocks++;

        if (! $block instanceof stdClass) {
            $codes[] = 'layout.block_shape';

            return;
        }

        $keys = array_keys(get_object_vars($block));
        sort($keys);
        if ($keys !== ['id', 'props', 'schemaVersion', 'type']) {
            $codes[] = 'layout.block_shape';
        }

        $id = $block->id ?? null;
        if (! is_string($id) || mb_strlen($id) < 1 || mb_strlen($id) > 64 || preg_match('/^[A-Za-z0-9_-]+$/', $id) !== 1) {
            $codes[] = 'layout.block_id';
        } else {
            if (isset($seenIds[$id])) {
                $codes[] = 'layout.duplicate_block_id:'.$id;
            }
            $seenIds[$id] = true;
        }

        $type = $block->type ?? null;
        $manifest = null;
        $schema = null;
        if (! is_string($type) || $type === '') {
            $codes[] = 'layout.block_type';
        } elseif (str_contains($type, '/')) {
            $codes[] = 'layout.third_party_type:'.$type;
        } elseif (preg_match('/^[a-z0-9][a-z0-9-]*$/', $type) !== 1) {
            $codes[] = 'layout.block_type';
        } elseif (! isset($this->blockManifests[$type])) {
            $codes[] = 'layout.unknown_block_type:'.$type;
        } else {
            $manifest = $this->blockManifests[$type];
            $schemaVersion = $block->schemaVersion ?? null;
            $schema = $this->schemaFor($manifest, $schemaVersion);
            if ($schema === null) {
                $codes[] = 'layout.unknown_schema:'.$type.'@'.self::renderScalar($schemaVersion);
            }
        }

        if ($nested && $manifest !== null && $schema !== null) {
            if (! empty($manifest['container'])) {
                $codes[] = 'layout.nested_section';
            } elseif (($manifest['category'] ?? null) === 'chrome') {
                $codes[] = 'layout.chrome_nested';
            } elseif ($type === 'page-labels') {
                $codes[] = 'layout.page_labels';
            }
        }

        $props = $block->props ?? null;
        if (! $props instanceof stdClass) {
            $codes[] = 'layout.props';

            return;
        }

        if (strlen((string) json_encode($props, LayoutDocument::ENCODE_FLAGS)) > self::MAX_PROPS_BYTES) {
            $codes[] = 'layout.props';
        }

        if ($manifest === null || $schema === null) {
            return;
        }

        $this->validateProps($props, $manifest, $schema, $codes, $boundSlots, $sources, $mediaCount);

        if (! $nested && ! empty($manifest['container']) && isset($props->children) && is_array($props->children)) {
            foreach ($props->children as $child) {
                $this->validateBlock($child, true, $codes, $seenIds, $boundSlots, $sources, $mediaCount, $totalBlocks);
            }
        }
    }

    /**
     * Site-page label documents (`{key}:labels` page types) hold exactly
     * one form-only `page-labels` block whose props are limited to the
     * label fields the catalog declares for that page; the block is
     * rejected everywhere else (it renders nothing on the storefront).
     *
     * @param  array<int, mixed>  $blocks
     * @param  array<int, string>  $codes
     */
    private function validatePageLabelsDocument(array $blocks, ?string $pageType, array &$codes): void
    {
        $labelsBlocks = [];
        foreach ($blocks as $block) {
            if ($block instanceof stdClass && ($block->type ?? null) === 'page-labels') {
                $labelsBlocks[] = $block;
            }
        }

        $isLabelsDocument = $pageType !== null && str_ends_with($pageType, ':labels');

        if (! $isLabelsDocument) {
            if ($labelsBlocks !== []) {
                $codes[] = 'layout.page_labels';
            }

            return;
        }

        if (count($blocks) !== 1 || count($labelsBlocks) !== 1) {
            $codes[] = 'layout.page_labels';

            return;
        }

        $key = substr($pageType, 0, -strlen(':labels'));
        $declared = array_column(SitePageRegistry::find($key)['labels'] ?? [], 'name');

        $props = $labelsBlocks[0]->props ?? null;
        if ($props instanceof stdClass) {
            foreach (array_keys(get_object_vars($props)) as $name) {
                if (! in_array($name, $declared, true)) {
                    $codes[] = 'props.unknown_field:'.$name;
                }
            }
        }
    }

    /**
     * Every binding declaration in the document (for the save-time
     * existence rule, plan §3.4).
     *
     * @return list<array{blockId: string, slot: string, provider: string, query: mixed}>
     */
    public function bindingDeclarations(LayoutDocument $document): array
    {
        $out = [];
        $walk = function (LayoutBlock|stdClass $block) use (&$out, &$walk): void {
            $manifest = $this->blockManifests[$block->type] ?? null;
            if ($manifest === null) {
                return;
            }
            /** @var array<string, mixed> $bindings */
            $bindings = $manifest['bindings'] ?? [];
            foreach (array_keys($bindings) as $slot) {
                $value = $block->props->{$slot} ?? null;
                if ($value instanceof stdClass && isset($value->provider) && is_string($value->provider)) {
                    $out[] = [
                        'blockId' => $block->id,
                        'slot' => (string) $slot,
                        'provider' => $value->provider,
                        'query' => $value->query ?? null,
                    ];
                }
            }
            if (! empty($manifest['container']) && isset($block->props->children) && is_array($block->props->children)) {
                foreach ($block->props->children as $child) {
                    if ($child instanceof stdClass && isset($child->type, $child->props) && $child->props instanceof stdClass) {
                        $walk($child);
                    }
                }
            }
        };

        foreach ($document->blocks() as $block) {
            $walk($block);
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $manifest
     * @return array<string, mixed>|null
     */
    private function schemaFor(array $manifest, mixed $version): ?array
    {
        $int = self::intValue($version);
        if ($int === null) {
            return null;
        }
        foreach ($manifest['schemas'] ?? [] as $schema) {
            if (is_array($schema) && (int) ($schema['version'] ?? 0) === $int) {
                return $schema;
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $manifest
     * @param  array<string, mixed>  $schema
     * @param  array<int, string>  $codes
     * @param  array<string, true>  $sources
     */
    private function validateProps(
        stdClass $props,
        array $manifest,
        array $schema,
        array &$codes,
        int &$boundSlots,
        array &$sources,
        int &$mediaCount,
    ): void {
        foreach (self::RESERVED_KEYS as $reserved) {
            // A container's declared `children` field is the nesting
            // carrier, not the reserved key of the same name (Phase 4A).
            if ($reserved === 'children' && ! empty($manifest['container'])) {
                continue;
            }
            if (property_exists($props, $reserved)) {
                $codes[] = 'layout.reserved_key:'.$reserved;
            }
        }

        /** @var array<string, mixed> $fields */
        $fields = $schema['fields'] ?? [];
        /** @var array<string, mixed> $bindings */
        $bindings = $manifest['bindings'] ?? [];

        $vars = get_object_vars($props);

        foreach ($vars as $key => $value) {
            if ($key === '_breakpoints') {
                continue;
            }
            if (! isset($fields[$key]) && ! array_key_exists($key, $bindings)) {
                $codes[] = 'props.unknown_field:'.$key;
            }
        }

        foreach ($fields as $name => $spec) {
            if (! is_array($spec)) {
                continue;
            }
            $value = $vars[$name] ?? null;
            if (! array_key_exists($name, $vars) || $value === null) {
                if (! empty($spec['required'])) {
                    $codes[] = 'props.missing_field:'.$name;
                }

                continue;
            }
            $this->validateValue($spec, $value, $name, $codes, $mediaCount);
        }

        $this->validateBreakpoints($vars['_breakpoints'] ?? null, $manifest, $fields, $codes, $mediaCount);

        foreach ($bindings as $slot => $allowed) {
            if (! array_key_exists($slot, $vars) || $vars[$slot] === null) {
                continue;
            }
            $boundSlots++;
            $binding = $vars[$slot];

            if (! $binding instanceof stdClass) {
                $codes[] = 'binding.shape:'.$slot;

                continue;
            }
            $bindingVars = get_object_vars($binding);
            $bindingKeys = array_keys($bindingVars);
            sort($bindingKeys);
            if ($bindingKeys !== ['provider', 'query']) {
                $codes[] = 'binding.shape:'.$slot;

                continue;
            }
            $provider = $bindingVars['provider'];
            $allowedList = is_array($allowed) ? $allowed : [$allowed];
            if (! is_string($provider) || ! in_array($provider, $allowedList, true)) {
                $codes[] = 'binding.provider:'.$slot;

                continue;
            }
            $sources[self::sourceKey($provider, $bindingVars['query'])] = true;
            foreach ($this->queries->validateQuery($bindingVars['query'], $provider) as $code) {
                $codes[] = $code;
            }
        }
    }

    /**
     * Breakpoint overrides (Phase 4B), mirroring the TS port: only
     * whitelisted props (`hidden` everywhere, manifest breakpointProps
     * otherwise), values judged by the base field spec.
     *
     * @param  array<string, mixed>  $manifest
     * @param  array<string, mixed>  $fields
     * @param  array<int, string>  $codes
     */
    private function validateBreakpoints(
        mixed $rawBreakpoints,
        array $manifest,
        array $fields,
        array &$codes,
        int &$mediaCount,
    ): void {
        if ($rawBreakpoints === null) {
            return;
        }
        if (! $rawBreakpoints instanceof stdClass) {
            $codes[] = 'props.type:_breakpoints';

            return;
        }

        foreach (get_object_vars($rawBreakpoints) as $bpName => $overrides) {
            if ($bpName !== 'mobile' && $bpName !== 'tablet') {
                $codes[] = 'props.unknown_field:_breakpoints.'.$bpName;

                continue;
            }
            if (! $overrides instanceof stdClass) {
                $codes[] = 'props.type:_breakpoints.'.$bpName;

                continue;
            }
            foreach (get_object_vars($overrides) as $prop => $value) {
                if ($prop === 'hidden') {
                    if (! is_bool($value)) {
                        $codes[] = 'props.type:_breakpoints.'.$bpName.'.hidden';
                    }

                    continue;
                }
                $whitelist = $manifest['breakpointProps'] ?? [];
                if (! is_array($whitelist) || ! in_array($prop, $whitelist, true) || ! isset($fields[$prop]) || ! is_array($fields[$prop])) {
                    $codes[] = 'props.breakpoint_prop:_breakpoints.'.$bpName.'.'.$prop;

                    continue;
                }
                if ($value !== null) {
                    $this->validateValue($fields[$prop], $value, '_breakpoints.'.$bpName.'.'.$prop, $codes, $mediaCount);
                }
            }
        }
    }

    private static function sourceKey(string $provider, mixed $query): string
    {
        return $provider.'|'.(string) json_encode($query, LayoutDocument::ENCODE_FLAGS);
    }

    /**
     * @param  array<string, mixed>  $spec
     * @param  array<int, string>  $codes
     */
    private function validateValue(array $spec, mixed $value, string $path, array &$codes, int &$mediaCount): void
    {
        $kind = (string) ($spec['kind'] ?? '');

        switch ($kind) {
            case 'text':
                if (! is_string($value)) {
                    $codes[] = 'props.type:'.$path;
                } elseif (mb_strlen($value) < 1 || mb_strlen($value) > (int) ($spec['maxLength'] ?? 500)
                    || preg_match('/[\r\n\x00-\x1F\x7F]/u', $value) === 1) {
                    $codes[] = 'props.rule:'.$path;
                }
                break;
            case 'textarea':
                if (! is_string($value)) {
                    $codes[] = 'props.type:'.$path;
                } elseif (mb_strlen($value) > (int) ($spec['maxLength'] ?? 5000)
                    || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', $value) === 1) {
                    $codes[] = 'props.rule:'.$path;
                }
                break;
            case 'richtext':
                if (! is_string($value)) {
                    $codes[] = 'props.type:'.$path;
                } else {
                    foreach ($this->richText->validate($value) as $code) {
                        $codes[] = $code;
                    }
                }
                break;
            case 'number':
                $this->validateNumber($spec, $value, $path, $codes);
                break;
            case 'boolean':
                if (! is_bool($value)) {
                    $codes[] = 'props.type:'.$path;
                }
                break;
            case 'select':
            case 'radio':
                if (! is_string($value)) {
                    $codes[] = 'props.type:'.$path;
                } elseif (isset($spec['options']) && ! in_array($value, $spec['options'], true)) {
                    $codes[] = 'props.rule:'.$path;
                }
                break;
            case 'color':
                if (! is_string($value)) {
                    $codes[] = 'props.type:'.$path;
                } elseif (preg_match('/^#[0-9a-f]{6}$/', $value) !== 1) {
                    $codes[] = 'props.rule:'.$path;
                }
                break;
            case 'link':
                if (! is_string($value)) {
                    $codes[] = 'props.type:'.$path;
                } elseif (mb_strlen($value) > (int) ($spec['maxLength'] ?? 2048)
                    || ! RichTextValidator::isValidLink($value)) {
                    $codes[] = 'props.rule:'.$path;
                }
                break;
            case 'image':
                $this->validateImage($value, $path, $codes, $mediaCount);
                break;
            case 'array':
                if (! is_array($value) || ($value !== [] && ! array_is_list($value))) {
                    $codes[] = 'props.type:'.$path;
                    break;
                }
                if (count($value) < (int) ($spec['minItems'] ?? 0) || count($value) > (int) ($spec['maxItems'] ?? 50)) {
                    $codes[] = 'props.rule:'.$path;
                }
                $itemSpec = $spec['items'] ?? null;
                if (is_array($itemSpec)) {
                    foreach ($value as $item) {
                        $this->validateValue($itemSpec, $item, $path, $codes, $mediaCount);
                    }
                }
                break;
            case 'object':
                if (! $value instanceof stdClass) {
                    $codes[] = 'props.type:'.$path;
                    break;
                }
                /** @var array<string, mixed> $subFields */
                $subFields = $spec['fields'] ?? [];
                $subVars = get_object_vars($value);
                foreach ($subVars as $key => $subValue) {
                    if (! isset($subFields[$key])) {
                        $codes[] = 'props.unknown_field:'.$path.'.'.$key;
                    }
                }
                foreach ($subFields as $name => $subSpec) {
                    if (! is_array($subSpec)) {
                        continue;
                    }
                    if (! array_key_exists($name, $subVars) || $subVars[$name] === null) {
                        if (! empty($subSpec['required'])) {
                            $codes[] = 'props.missing_field:'.$path.'.'.$name;
                        }

                        continue;
                    }
                    $this->validateValue($subSpec, $subVars[$name], $path.'.'.$name, $codes, $mediaCount);
                }
                break;
            default:
                $codes[] = 'props.type:'.$path;
                break;
        }
    }

    /**
     * @param  array<string, mixed>  $spec
     * @param  array<int, string>  $codes
     */
    private function validateNumber(array $spec, mixed $value, string $path, array &$codes): void
    {
        if ((! is_int($value) && ! is_float($value))
            || (is_float($value) && ! is_finite($value))) {
            $codes[] = 'props.type:'.$path;

            return;
        }

        $absTooLarge = is_int($value)
            ? abs($value) > self::MAX_SAFE_INTEGER
            : abs($value) > (float) self::MAX_SAFE_INTEGER;

        if ($absTooLarge) {
            $codes[] = 'props.rule:'.$path;

            return;
        }

        if (! empty($spec['integer']) && is_float($value) && floor($value) !== $value) {
            $codes[] = 'props.rule:'.$path;

            return;
        }

        if ((isset($spec['min']) && $value < $spec['min']) || (isset($spec['max']) && $value > $spec['max'])) {
            $codes[] = 'props.rule:'.$path;
        }
    }

    /** @param array<int, string> $codes */
    private function validateImage(mixed $value, string $path, array &$codes, int &$mediaCount): void
    {
        if (! $value instanceof stdClass) {
            $codes[] = 'props.type:'.$path;

            return;
        }
        $mediaCount++;

        $vars = get_object_vars($value);
        foreach ($vars as $key => $subValue) {
            if ($key !== 'media_id' && $key !== 'alt') {
                $codes[] = 'props.unknown_field:'.$path.'.'.$key;
            }
        }
        if (! array_key_exists('media_id', $vars)) {
            $codes[] = 'props.missing_field:'.$path.'.media_id';
        }
        if (! array_key_exists('alt', $vars)) {
            $codes[] = 'props.missing_field:'.$path.'.alt';
        }

        if (array_key_exists('media_id', $vars)) {
            $mediaId = $vars['media_id'];
            $int = self::intValue($mediaId);
            if ($int === null) {
                $codes[] = 'props.type:media_id';
            } elseif ($int < 1 || $int > self::MAX_SAFE_INTEGER) {
                $codes[] = 'props.rule:media_id';
            }
        }
        if (array_key_exists('alt', $vars)) {
            if (! is_string($vars['alt'])) {
                $codes[] = 'props.type:alt';
            } elseif (mb_strlen($vars['alt']) > 500) {
                $codes[] = 'props.rule:alt';
            }
        }
    }

    private static function intValue(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value;
        }
        if (is_float($value) && is_finite($value) && floor($value) === $value) {
            return (int) $value;
        }

        return null;
    }

    private static function renderScalar(mixed $value): string
    {
        return is_scalar($value) ? (string) $value : '';
    }
}
