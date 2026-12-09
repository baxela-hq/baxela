import type { Request } from 'express';

/**
 * Laravel `$request->ip()` parity: the direct client IP without the
 * IPv4-mapped IPv6 prefix Express reports when the server binds `::`
 * (Laravel/Symfony reports '127.0.0.1').
 */
export function clientIp(req: Request): string | null {
    const ip = req.ip ?? req.socket?.remoteAddress ?? null;
    return ip ? ip.replace(/^::ffff:/, '') : null;
}

/**
 * The store locale for the request (Laravel `app()->getLocale()`). The
 * harness pins `Accept-Language: en`; the full active-language negotiation
 * arrives with the i18n work (Phase Z). Defaults to `en`.
 */
export function resolveLocale(req: Request, fallback = 'en'): string {
    const header = req.headers['accept-language'];
    if (typeof header !== 'string' || header.trim() === '') return fallback;
    const tag = (header.split(',')[0] ?? '').split(';')[0]?.trim() ?? '';
    const primary = tag.split('-')[0]?.toLowerCase() ?? '';
    return primary.length > 0 ? primary : fallback;
}
