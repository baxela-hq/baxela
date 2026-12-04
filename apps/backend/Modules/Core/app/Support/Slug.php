<?php

namespace Modules\Core\Support;

use Illuminate\Database\Eloquent\Model;

/**
 * Unicode-safe slugifier. Str::slug() transliterates everything
 * non-ASCII away (Persian text ends up as 'tyshrt-klasyk-mrdanh' or an
 * empty string), which is wrong for a Persian-first store — so this
 * folds Latin accents to ASCII but keeps other scripts: lowercase,
 * punctuation stripped, whitespace and separator runs collapsed to
 * single dashes.
 *
 * The admin mirrors this algorithm in `src/shared/lib/slug.ts`; keep the
 * two in sync when changing either side.
 */
final class Slug
{
    public static function slugify(string $value): string
    {
        // Fold Latin-1/Latin Extended letters (é → e, ñ → n, ß → ss) while
        // leaving Persian/Arabic/CJK letters untouched. iconv is limited to
        // letter code points so symbols like × are stripped by the regex
        // below instead of being transliterated into 'x'.
        $slug = (string) preg_replace_callback(
            '/[\x{00C0}-\x{024F}\x{1E00}-\x{1EFF}]/u',
            static function (array $match): string {
                if (preg_match('/^\p{L}$/u', $match[0]) !== 1) {
                    return $match[0];
                }

                $transliterated = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $match[0]);

                return $transliterated === false ? $match[0] : $transliterated;
            },
            trim($value),
        );

        $slug = mb_strtolower($slug);
        $slug = (string) preg_replace('/[^\p{L}\p{N}\s-]+/u', '', $slug);
        $slug = (string) preg_replace('/[\s-]+/u', '-', $slug);

        return trim($slug, '-');
    }

    /**
     * Return the slug, suffixed with -2, -3, … until it is unique for the
     * given model/language/tenant. The caller's model carries the tenant
     * scope, so the uniqueness check is tenant-aware without a raw query.
     *
     * @param  class-string<Model>  $model
     * @param  array<string, mixed>  $conditions
     */
    public static function unique(
        string $slug,
        string $model,
        string $column,
        array $conditions = [],
        ?string $ignoreColumn = null,
        int|string|null $ignoreId = null,
    ): string {
        // Leave room for a suffix inside the 255-char column limit.
        $base = mb_substr(self::slugify($slug), 0, 240);

        if ($base === '') {
            return '';
        }

        $candidate = $base;
        $suffix = 2;

        while (
            $model::query()
                ->where($conditions)
                ->where($column, $candidate)
                ->when(
                    $ignoreColumn !== null && $ignoreId !== null,
                    static fn ($query) => $query->where($ignoreColumn, '!=', $ignoreId),
                )
                ->exists()
        ) {
            $candidate = $base.'-'.$suffix;
            $suffix++;
        }

        return $candidate;
    }

    public static function isReserved(string $slug): bool
    {
        /** @var array<int, string> $reserved */
        $reserved = config('core.slugs.reserved', []);

        return in_array(
            self::slugify($slug),
            array_map(self::slugify(...), $reserved),
            true,
        );
    }
}
