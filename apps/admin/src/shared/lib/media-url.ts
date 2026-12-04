// Stored media references (multi-tenancy §6.4) are host-independent storage
// keys ("media/<tenant>/…"), not absolute URLs — seeders and the media picker
// both persist the key. Media library resources additionally expose a rendered
// absolute `url`, and older rows may still carry one. Resolve either form to
// something an <img src> can load, mirroring the storefront's lib/media-url.ts:
//
//  - absolute http(s)/protocol-relative (and data:/blob:) URLs pass through;
//  - a backend-rooted path ("/storage/…") resolves against the API origin;
//  - any other rooted path stays on the admin origin (admin-served assets);
//  - a bare storage key resolves against the API origin, which serves
//    /storage/<key>. The admin host does not proxy storage, so the API origin
//    is what works in both the develop stack and a split production deploy.

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

function apiOrigin(): string {
  try {
    return new URL(API_BASE_URL).origin
  } catch {
    // Relative API base (same-origin deploy) — leave the origin empty.
    return ''
  }
}

function isAbsolute(url: string): boolean {
  return /^(https?:)?\/\//i.test(url) || /^(data|blob):/i.test(url)
}

/**
 * Resolve a stored media reference to an absolute, browser-loadable URL.
 */
export function resolveMediaUrl(
  url: string | null | undefined
): string | undefined {
  if (!url) {
    return undefined
  }

  if (isAbsolute(url)) {
    return url
  }

  if (url.startsWith('/storage/')) {
    return `${apiOrigin()}${url}`
  }

  if (url.startsWith('/')) {
    return url
  }

  return `${apiOrigin()}/storage/${url.replace(/^\/+/, '')}`
}
