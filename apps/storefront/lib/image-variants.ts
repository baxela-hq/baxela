// Image variant selection helpers (gap-C3): only completed variants are
// advertised by the API; anything missing falls back to the original URL.
// srcset descriptors use the variant's ACTUAL intrinsic width — presets
// never upscale, so a 300px original's thumb is 300px wide.
//
// Every candidate goes through mediaUrl(): completed variants are absolute
// already, while the bare-key fallback (multi-tenancy §6.4) is resolved to
// the API storage origin.

import type { ApiImageVariants } from "@/lib/api/types";
import { mediaUrl } from "@/lib/media-url";

export function variantUrl(
  variants: ApiImageVariants | undefined | null,
  name: string,
  fallback: string | null | undefined,
  origin?: string | null,
): string | null {
  return mediaUrl(variants?.[name]?.url ?? fallback ?? null, origin) ?? null;
}

/**
 * srcset built from the named variants in the given order, each with its
 * real width descriptor; null when fewer than two widths are available
 * (a single candidate needs no srcset).
 */
export function variantSrcSet(
  variants: ApiImageVariants | undefined | null,
  names: string[],
  origin?: string | null,
): string | null {
  const entries = names
    .map((name) => ({ variant: variants?.[name] }))
    .filter((e): e is { variant: ApiImageVariants[string] } => Boolean(e.variant));

  if (entries.length < 2) {
    return null;
  }

  return entries
    .map((e) => `${mediaUrl(e.variant.url, origin)} ${e.variant.width}w`)
    .join(", ");
}