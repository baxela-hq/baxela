<?php

namespace Modules\Builder\Layout;

use stdClass;

/**
 * Validates binding queries and provider outputs against the binding
 * manifests (plan §3.4). Inputs are decoded JSON trees (objects kept
 * distinct from arrays) or the resolver's plain arrays.
 */
class BindingQueryValidator
{
    private const int MAX_SAFE_INTEGER = 9007199254740991;

    /** @var array<string, array<string, mixed>> */
    private array $manifests;

    /** @param array<string, array<string, mixed>>|null $manifests */
    public function __construct(?array $manifests = null)
    {
        $this->manifests = $manifests ?? (require module_path('Builder', 'binding-manifests.php'));
    }

    /** @return array<string, mixed>|null */
    public function manifest(string $provider): ?array
    {
        return $this->manifests[$provider] ?? null;
    }

    /** @return list<string> */
    public function validateQuery(mixed $query, string $provider): array
    {
        $manifest = $this->manifest($provider);
        if ($manifest === null || ! isset($manifest['query']) || ! is_array($manifest['query'])) {
            return ['query.unknown_provider'];
        }

        /** @var array<string, array<string, mixed>> $specs */
        $specs = $manifest['query'];

        if ($query instanceof stdClass) {
            $values = get_object_vars($query);
        } elseif (is_array($query) && ($query === [] || array_is_list($query))) {
            return ['query.not_an_object'];
        } elseif (is_array($query)) {
            $values = $query;
        } else {
            return ['query.not_an_object'];
        }

        $codes = [];

        foreach ($specs as $key => $spec) {
            if (! array_key_exists($key, $values)) {
                $codes[] = 'query.missing_key:'.$key;
            }
        }

        foreach ($values as $key => $value) {
            if (! array_key_exists($key, $specs)) {
                $codes[] = 'query.unknown_key:'.$key;
            }
        }

        $pick = $values['pick'] ?? null;

        foreach ($specs as $key => $spec) {
            if (! array_key_exists($key, $values)) {
                continue;
            }
            $value = $values[$key];

            if ($value === null) {
                if (! empty($spec['nullable']) && ! isset($spec['nullableUnlessPick'])) {
                    continue;
                }
                if (isset($spec['nullableUnlessPick'])) {
                    // Null is valid exactly when pick is not the owning pick.
                    if ($pick !== $spec['nullableUnlessPick']) {
                        continue;
                    }
                    $codes[] = 'query.rule:'.$key;

                    continue;
                }
                $codes[] = 'query.null_not_allowed:'.$key;

                continue;
            }

            // A value where only null is allowed (nullableUnlessPick, other pick).
            if (isset($spec['nullableUnlessPick']) && $pick !== $spec['nullableUnlessPick']) {
                // Still type-check first so "8" reports query.type.
                $typeCode = $this->queryTypeCode($value, $spec, $key);
                $codes[] = $typeCode ?? 'query.rule:'.$key;

                continue;
            }

            $typeCode = $this->queryTypeCode($value, $spec, $key);
            if ($typeCode !== null) {
                $codes[] = $typeCode;

                continue;
            }

            $ruleCode = $this->queryRuleCode($value, $spec, $key);
            if ($ruleCode !== null) {
                $codes[] = $ruleCode;
            }
        }

        return $codes;
    }

    /** The integer value when $value is an integer or integral float. */
    private static function intValue(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value;
        }
        if (is_float($value) && is_finite($value) && floor($value) === $value && $value <= (float) self::MAX_SAFE_INTEGER && $value >= (float) -self::MAX_SAFE_INTEGER) {
            return (int) $value;
        }

        return null;
    }

    /** @param array<string, mixed> $spec */
    private function queryTypeCode(mixed $value, array $spec, string $key): ?string
    {
        return match ($spec['type'] ?? null) {
            'string' => is_string($value) ? null : 'query.type:'.$key,
            'boolean' => is_bool($value) ? null : 'query.type:'.$key,
            'integer' => self::intValue($value) !== null ? null : 'query.type:'.$key,
            default => 'query.type:'.$key,
        };
    }

    /** @param array<string, mixed> $spec */
    private function queryRuleCode(mixed $value, array $spec, string $key): ?string
    {
        if (($spec['type'] ?? null) === 'integer') {
            $int = self::intValue($value);
            if ($int !== null && (abs($int) > self::MAX_SAFE_INTEGER
                || (isset($spec['min']) && $int < (int) $spec['min'])
                || (isset($spec['max']) && $int > (int) $spec['max']))) {
                return 'query.rule:'.$key;
            }
            // Out-of-safe-range integers that did not fit intValue as float.
            if (is_int($value) && abs($value) > self::MAX_SAFE_INTEGER) {
                return 'query.rule:'.$key;
            }
        }

        if (($spec['type'] ?? null) === 'string' && is_string($value)) {
            if (isset($spec['options']) && ! in_array($value, $spec['options'], true)) {
                return 'query.rule:'.$key;
            }
            $length = mb_strlen($value);
            if ((isset($spec['minLength']) && $length < (int) $spec['minLength'])
                || (isset($spec['maxLength']) && $length > (int) $spec['maxLength'])) {
                return 'query.rule:'.$key;
            }
            if (! empty($spec['noWhitespace']) && preg_match('/\s/u', $value) === 1) {
                return 'query.rule:'.$key;
            }
        }

        return null;
    }

    /**
     * Validate one provider output item (plan §3.4 output contracts).
     * Accepts decoded trees (stdClass) and plain arrays alike.
     *
     * @return list<string>
     */
    public function validateOutput(mixed $item, string $provider): array
    {
        $manifest = $this->manifest($provider);
        if ($manifest === null || ! isset($manifest['output']) || ! is_array($manifest['output'])) {
            return ['output.unknown_provider'];
        }

        $item = self::mapOf($item);
        if ($item === null) {
            return ['output.type'];
        }

        /** @var array<string, array<string, mixed>> $specs */
        $specs = $manifest['output'];
        $codes = [];

        foreach ($specs as $key => $spec) {
            if (! array_key_exists($key, $item)) {
                $codes[] = 'output.missing_key:'.$key;
            }
        }

        foreach ($specs as $key => $spec) {
            if (! array_key_exists($key, $item)) {
                continue;
            }
            $code = $this->outputValueCode($item[$key], $spec, $key, 'output');
            if ($code !== null) {
                $codes[] = $code;
            }
        }

        return $codes;
    }

    /**
     * @param  array<string, mixed>  $spec
     */
    private function outputValueCode(mixed $value, array $spec, string $key, string $prefix): ?string
    {
        $type = (string) ($spec['type'] ?? '');
        $nullable = str_ends_with($type, '_or_null');
        $base = $nullable ? substr($type, 0, -8) : $type;

        if ($value === null) {
            return $nullable ? null : $prefix.'.null_not_allowed:'.$key;
        }

        return match ($base) {
            'integer' => $this->outputIntCode($value, $spec, $key, $prefix),
            'string' => is_string($value)
                ? (isset($spec['options']) && ! in_array($value, $spec['options'], true) ? $prefix.'.rule:'.$key : null)
                : $prefix.'.type:'.$key,
            'decimal' => $this->outputDecimalCode($value, $key, $prefix),
            'timestamp' => $this->outputTimestampCode($value, $key, $prefix),
            'object' => $this->outputObjectCode($value, $spec, $key, $prefix),
            'array' => $this->outputArrayCode($value, $spec, $key, $prefix),
            default => $prefix.'.type:'.$key,
        };
    }

    /** @param array<string, mixed> $spec */
    private function outputIntCode(mixed $value, array $spec, string $key, string $prefix): ?string
    {
        $int = self::intValue($value);
        if ($int === null) {
            return $prefix.'.type:'.$key;
        }
        if (isset($spec['min']) && $int < (int) $spec['min']) {
            return $prefix.'.rule:'.$key;
        }

        return null;
    }

    private function outputDecimalCode(mixed $value, string $key, string $prefix): ?string
    {
        if (! is_string($value) || preg_match('/^\d+\.\d{2}$/', $value) !== 1) {
            return $prefix.'.type:'.$key;
        }

        return null;
    }

    private function outputTimestampCode(mixed $value, string $key, string $prefix): ?string
    {
        if (! is_string($value)
            || preg_match('/^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/', $value, $m) !== 1
            || ! checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
            return $prefix.'.type:'.$key;
        }

        return null;
    }

    /**
     * The map form of a JSON object (stdClass or non-list array), or
     * null. An empty JSON array is a list, not an object (plan §3.4).
     *
     * @return array<string, mixed>|null
     */
    private static function mapOf(mixed $value): ?array
    {
        if ($value instanceof stdClass) {
            /** @var array<string, mixed> $vars */
            $vars = get_object_vars($value);

            return $vars;
        }
        if (is_array($value) && ($value === [] || ! array_is_list($value))) {
            // An empty PHP array is ambiguous; JSON [] decodes to it and
            // must not pass as an object, but resolver-built plain
            // arrays use (object) for empty maps before validation.
            // Treat [] as a list here and let stdClass carry empties.
            if ($value === []) {
                return null;
            }

            return $value;
        }

        return null;
    }

    /** @param array<string, mixed> $spec */
    private function outputObjectCode(mixed $value, array $spec, string $key, string $prefix): ?string
    {
        $map = self::mapOf($value);
        if ($map === null) {
            return $prefix.'.type:'.$key;
        }
        $value = $map;

        if (isset($spec['values']) && is_array($spec['values'])) {
            /** @var array<string, array<string, mixed>> $valueSpec */
            $valueSpec = $spec['values'];
            foreach ($value as $entry) {
                $entry = self::mapOf($entry);
                if ($entry === null) {
                    return $prefix.'.type:'.$key;
                }
                foreach ($valueSpec as $subKey => $subSpec) {
                    if (! array_key_exists($subKey, $entry)) {
                        return $prefix.'.missing_key:'.$subKey;
                    }
                    $code = $this->outputValueCode($entry[$subKey], $subSpec, $subKey, $prefix);
                    if ($code !== null) {
                        return $code;
                    }
                }
            }

            return null;
        }

        if (isset($spec['fields']) && is_array($spec['fields'])) {
            /** @var array<string, array<string, mixed>> $fields */
            $fields = $spec['fields'];
            foreach ($fields as $subKey => $subSpec) {
                if (! array_key_exists($subKey, $value)) {
                    return $prefix.'.missing_key:'.$subKey;
                }
            }
            foreach ($fields as $subKey => $subSpec) {
                $code = $this->outputValueCode($value[$subKey], $subSpec, $subKey, $prefix);
                if ($code !== null) {
                    return $code;
                }
            }
        }

        return null;
    }

    /** @param array<string, mixed> $spec */
    private function outputArrayCode(mixed $value, array $spec, string $key, string $prefix): ?string
    {
        if (! is_array($value) || ($value !== [] && ! array_is_list($value))) {
            return $prefix.'.type:'.$key;
        }
        if (! isset($spec['items']) || ! is_array($spec['items'])) {
            return null;
        }
        /** @var array<string, mixed> $itemSpec */
        $itemSpec = $spec['items'];
        foreach ($value as $entry) {
            $code = $this->outputValueCode($entry, $itemSpec, $key, $prefix);
            if ($code !== null) {
                return $code;
            }
        }

        return null;
    }
}
