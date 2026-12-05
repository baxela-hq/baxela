<?php

namespace Modules\Builder\Layout;

use DOMCdataSection;
use DOMComment;
use DOMDocument;
use DOMElement;
use DOMNode;
use DOMProcessingInstruction;
use DOMXPath;

/**
 * Validates rich-text HTML against contracts/rich-text.json (plan
 * §3.5, §3.7): parsed with DOMDocument, rejected — never cleaned.
 */
class RichTextValidator
{
    /** @var array<string, mixed> */
    private array $config;

    /** @param array<string, mixed>|null $config */
    public function __construct(?array $config = null)
    {
        $this->config = $config ?? (require module_path('Builder', 'rich-text.php'));
    }

    /** @return list<string> error codes (empty when valid) */
    public function validate(string $html): array
    {
        $maxLength = (int) ($this->config['maxLength'] ?? 50000);
        if (mb_strlen($html) > $maxLength) {
            return ['richtext.too_long'];
        }

        if (trim($html) === '') {
            return [];
        }

        /** @var list<string> $tags */
        $tags = $this->config['tags'];
        /** @var array<string, mixed> $attributes */
        $attributes = $this->config['attributes'];
        /** @var array<string, list<string>> $style */
        $style = $this->config['style'];

        $previous = libxml_use_internal_errors(true);
        $doc = new DOMDocument('1.0', 'UTF-8');
        $loaded = $doc->loadHTML(
            '<?xml encoding="utf-8" ?><div data-builder-root="1">'.$html.'</div>',
            LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING
        );
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        if (! $loaded) {
            return ['richtext.unparsable'];
        }

        $xpath = new DOMXPath($doc);
        $roots = $xpath->query('//div[@data-builder-root="1"]');
        $root = $roots !== false ? $roots->item(0) : null;
        if ($root === null) {
            return ['richtext.unparsable'];
        }

        $codes = [];
        $this->walk($root, $tags, $attributes, $style, $codes, true);

        return $codes;
    }

    /**
     * @param  list<string>  $tags
     * @param  array<string, mixed>  $attributes
     * @param  array<string, list<string>>  $style
     * @param  list<string>  $codes
     */
    private function walk(DOMNode $node, array $tags, array $attributes, array $style, array &$codes, bool $isRoot = false): void
    {
        foreach ($node->childNodes ?? [] as $child) {
            if ($child instanceof DOMComment || $child instanceof DOMProcessingInstruction || $child instanceof DOMCdataSection) {
                $codes[] = 'richtext.comment';

                continue;
            }

            if ($child instanceof DOMElement) {
                $tag = strtolower($child->tagName);

                if (! in_array($tag, $tags, true)) {
                    $codes[] = 'richtext.tag:'.$tag;
                }

                $allowed = $attributes[$tag] ?? [];
                if (! is_array($allowed)) {
                    $allowed = [];
                }

                foreach ($child->attributes ?? [] as $attr) {
                    $name = strtolower($attr->nodeName);
                    if ($tag === 'div' && $isRoot && $name === 'data-builder-root') {
                        continue;
                    }
                    if (! array_key_exists($name, $allowed)) {
                        $codes[] = 'richtext.attribute:'.$name;

                        continue;
                    }
                    $value = $attr->nodeValue;
                    if ($name === 'href' && ! self::isValidLink($value)) {
                        $codes[] = 'richtext.link';
                    } elseif ($name === 'target' && $value !== '_blank') {
                        $codes[] = 'richtext.attribute:target';
                    } elseif ($name === 'rel') {
                        $allowedRel = $allowed['rel'] ?? [];
                        $tokens = preg_split('/\s+/', trim($value)) ?: [];
                        foreach ($tokens as $token) {
                            if ($token !== '' && is_array($allowedRel) && ! in_array($token, $allowedRel, true)) {
                                $codes[] = 'richtext.attribute:rel';
                                break;
                            }
                        }
                    } elseif ($name === 'style' && ! $this->isValidStyle($value, $style)) {
                        $codes[] = 'richtext.style';
                    }
                }

                $this->walk($child, $tags, $attributes, $style, $codes);
            }
        }
    }

    /** @param array<string, list<string>> $style */
    private function isValidStyle(string $value, array $style): bool
    {
        $declarations = array_filter(array_map('trim', explode(';', $value)), static fn (string $d): bool => $d !== '');
        if (count($declarations) !== 1 || ! isset($style['text-align'])) {
            return false;
        }
        $declaration = (string) array_values($declarations)[0];

        return preg_match('/^text-align\s*:\s*(left|center|right|justify)$/', $declaration) === 1
            && in_array(trim((string) explode(':', $declaration, 2)[1]), $style['text-align'], true);
    }

    /**
     * The link rules of plan §3.5: a root-relative path with exactly
     * one leading slash, or an https:// URL with a host; no backslash,
     * whitespace or control character, at most 2048 code points.
     */
    public static function isValidLink(string $value): bool
    {
        if (mb_strlen($value) > 2048 || str_contains($value, '\\')) {
            return false;
        }
        if (preg_match('/[\s\x00-\x1F\x7F]/u', $value) === 1) {
            return false;
        }
        if (str_starts_with($value, 'https://')) {
            $host = parse_url($value, PHP_URL_HOST);

            return is_string($host) && $host !== '';
        }
        if (str_starts_with($value, '/')) {
            $second = mb_substr($value, 1, 1);

            return $second !== '/' && $second !== '\\';
        }

        return false;
    }
}
