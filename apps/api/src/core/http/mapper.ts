// Port of Laravel's JsonResource response wrapping — the envelope every
// endpoint returns:
//   single resource        → { data: {...} }          (JsonResource default wrap)
//   plain collection       → { data: [...] }
//   paginated collection   → { data: [...], links, meta }
// Key order is part of parity; keep data → links → meta.

import type { Request } from 'express';
import { currentPage, perPage } from './pagination';
import {
    buildLinks,
    buildMeta,
    type LengthAwarePage,
    type PaginationLinks,
    type PaginationMeta,
} from './paginator';

/** Laravel resolveCurrentPath(): scheme://host/path — full URL, no query string. */
export function requestPath(req: Request): string {
    const original = req.originalUrl ?? req.url;
    const pathOnly = original.split('?')[0]!;
    return `${req.protocol}://${req.get('host') ?? ''}${pathOnly}`;
}

export interface SingleResponse<T> {
    data: T;
}

export interface CollectionResponse<T> {
    data: T[];
}

export interface PaginatedResponse<T> {
    data: T[];
    links: PaginationLinks;
    meta: PaginationMeta;
}

/** JsonResource single wrap. */
export function single<T>(resource: T): SingleResponse<T> {
    return { data: resource };
}

/** AnonymousResourceCollection over a plain array. */
export function collection<T>(items: T[]): CollectionResponse<T> {
    return { data: items };
}

/** ResourceCollection over a paginator: { data, links, meta }. */
export function paginated<T>(page: LengthAwarePage<T>, req: Request): PaginatedResponse<T> {
    const path = requestPath(req);
    return {
        data: page.items,
        links: buildLinks(page, path),
        meta: buildMeta(page, path),
    };
}

/** Build the paginator view-model from a request query + one DB page. */
export function makePage<T>(
    items: T[],
    total: number,
    query: Record<string, unknown>,
): LengthAwarePage<T> {
    return {
        items,
        total,
        perPage: perPage(query),
        currentPage: currentPage(query),
    };
}
