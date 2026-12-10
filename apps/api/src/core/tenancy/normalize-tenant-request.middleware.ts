// Port of NormalizeTenantRequest (multi-tenancy §3.1) — Stage 1, GLOBAL,
// before the router matches a route: pure transport normalization of the
// candidate tenant signals, parked as typed request properties for
// Stage 2 (ResolveTenantGuard). No route, no DB, no principal, no decisions.
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { domainToASCII } from 'node:url';
import type { NextFunction, Request, Response } from 'express';

export const ATTR_HOST = 'tenant.host';
export const ATTR_TENANT_ID = 'tenant.candidate_id';
export const ATTR_TENANT_HOST = 'tenant.candidate_host';

export interface TenantSignalCarrier extends Request {
    [ATTR_HOST]?: string | null;
    [ATTR_TENANT_ID]?: number | null;
    [ATTR_TENANT_HOST]?: string | null;
}

const isProduction = process.env['NODE_ENV'] === 'production';

/**
 * Lowercase, punycode, no port, no trailing dot; null for anything that is
 * not a usable DNS name (empty, an IP literal, or `*.local` in production).
 * IP literals are refused rather than resolved: no store is ever addressed
 * by IP.
 */
export function normalizeHost(host: string | null | undefined): string | null {
    let value = (host ?? '').toString().trim().toLowerCase();
    value = value.replace(/\.+$/, '');
    value = value.replace(/:\d+$/, '');

    if (value === '' || isIpLiteral(value)) {
        return null;
    }

    const ascii = domainToASCII(value);
    if (ascii && ascii !== '') value = ascii.toLowerCase();

    if (isProduction && value.endsWith('.local')) {
        return null;
    }

    return value;
}

function isIpLiteral(value: string): boolean {
    // IPv4 or bracketed/bare IPv6 — filter_var(FILTER_VALIDATE_IP) parity.
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(value) || value.includes(':');
}

@Injectable()
export class NormalizeTenantRequestMiddleware implements NestMiddleware {
    use(req: TenantSignalCarrier, _res: Response, next: NextFunction): void {
        // Raw header in; normalizeHost owns all stripping (port/dot/IP) so
        // IPv6 literals survive intact until the IP check rejects them.
        req[ATTR_HOST] = normalizeHost(req.headers['host'] ?? null);

        const id = (req.headers['x-tenant-id'] ?? '').toString().trim();
        req[ATTR_TENANT_ID] = /^[1-9]\d{0,17}$/.test(id) ? Number(id) : null;

        const tenantHost = req.headers['x-tenant-host'];
        const host = Array.isArray(tenantHost) ? tenantHost[0] : tenantHost;
        req[ATTR_TENANT_HOST] = host && host !== '' ? normalizeHost(host) : null;

        next();
    }
}
