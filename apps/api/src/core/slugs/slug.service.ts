// Port of Modules\Core\Support\Slug — Unicode-safe slugification (Persian
// kept; deliberately NOT Laravel's Str::slug) + uniqueness loop. Mirrored
// in apps/admin/src/shared/lib/slug.ts — keep in sync.
export class SlugService {
    /**
     * trim → transliterate only Latin-1/Latin-Ext supplement → lowercase →
     * strip [^letter number space -] → collapse [space -]+ → '-' → trim '-'.
     */
    slugify(value: string): string {
        let slug = value.trim();
        slug = transliterateLatinExt(slug);
        slug = slug.toLowerCase();
        slug = slug.replace(/[^\p{L}\p{N}\s-]/gu, '');
        slug = slug.replace(/[\s-]+/gu, '-');
        slug = slug.replace(/^-+|-+$/gu, '');
        return slug;
    }

    /**
     * Uniqueness loop: base = slugify truncated to 240 (room in a 255
     * column); suffix -2, -3, … while the candidate exists. `exists` is a
     * caller-supplied query (the model scope provides tenant-awareness in
     * Laravel; here the repository action supplies it).
     */
    async unique(
        value: string,
        exists: (candidate: string) => Promise<boolean>,
        options: { ignoreId?: number | string | null } = {},
    ): Promise<string> {
        const base = this.slugify(value).slice(0, 240);
        if (base === '') return '';

        let candidate = base;
        let suffix = 2;
        while (await exists(candidate)) {
            void options.ignoreId; // caller's `exists` callback applies the exemption
            candidate = `${base}-${suffix++}`;
        }
        return candidate;
    }
}

// PHP: iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE') over the Latin-1
// Supplement + Latin Extended ranges only; every other script passes
// through untouched.
const LATIN_MAP: Record<string, string> = {
    à: 'a', á: 'a', â: 'a', ã: 'a', ä: 'a', å: 'a', ā: 'a', ă: 'a', ą: 'a',
    è: 'e', é: 'e', ê: 'e', ë: 'e', ē: 'e', ĕ: 'e', ė: 'e', ę: 'e', ě: 'e',
    ì: 'i', í: 'i', î: 'i', ï: 'i', ī: 'i', ĭ: 'i', į: 'i', ı: 'i',
    ò: 'o', ó: 'o', ô: 'o', õ: 'o', ö: 'o', ø: 'o', ō: 'o', ŏ: 'o', ő: 'o',
    ù: 'u', ú: 'u', û: 'u', ü: 'u', ū: 'u', ŭ: 'u', ů: 'u', ű: 'u', ų: 'u',
    ç: 'c', č: 'c', ć: 'c', ĉ: 'c', ċ: 'c',
    ñ: 'n', ń: 'n', ň: 'n', ŋ: 'n',
    ß: 'ss', ð: 'd', ď: 'd', đ: 'd',
    þ: 'th',
    ł: 'l', ĺ: 'l', ļ: 'l', ŀ: 'l',
    ś: 's', š: 's', ŝ: 's', ş: 's',
    ż: 'z', ź: 'z', ž: 'z',
    ÿ: 'y', ý: 'y', ŷ: 'y',
};

function transliterateLatinExt(value: string): string {
    return value.replace(/[\u00C0-\u024F\u1E00-\u1EFF]/gu, (ch) => {
        const lower = LATIN_MAP[ch.toLowerCase()] ?? ch;
        return ch === ch.toLowerCase() ? lower : lower.toUpperCase();
    });
}
