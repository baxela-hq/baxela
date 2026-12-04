// Mirrors Modules/Core/app/Support/Slug.php: fold Latin accents to ASCII,
// keep other scripts (Persian/CJK) intact, lowercase, strip punctuation,
// collapse whitespace and hyphen runs. Keep both sides in sync.

const LATIN_SPECIALS: Record<string, string> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  ł: 'l',
  ı: 'i',
}

export function slugify(value: string): string {
  const folded = value
    .toLowerCase()
    .replace(/[ßæœøđðþłı]/g, (char) => LATIN_SPECIALS[char] ?? char)
    // NFD splits é into e + combining accent; drop the mark only when the
    // base is Latin so Persian/Arabic diacritics survive.
    .normalize('NFD')
    .replace(/([A-Za-z])[\u0300-\u036f]+/g, '$1')

  return folded
    .trim()
    .replace(/[^\p{L}\p{N}\s-]+/gu, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
