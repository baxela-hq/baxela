// Faithful port of Laravel's LengthAwarePaginator JSON serialization as
// consumed by JsonResource collections — the exact bytes list endpoints emit.
//
// Sources (vendor, pinned):
//   - LengthAwarePaginator::toArray / linkCollection / elements
//   - UrlWindow (onEachSide = 3)
//   - AbstractPaginator::url / firstItem / lastItem / previousPageUrl / nextPageUrl
//   - ResourceCollection::paginationInformation → top-level {links, meta}
//     with meta = toArray minus the four *_url keys.
//   - lang/en/pagination.php label strings.

export interface LengthAwarePage<T> {
    items: T[];
    total: number;
    perPage: number;
    currentPage: number;
}

export interface PageLink {
    url: string | null;
    label: string;
    /** Present on numbered/prev/next entries (null at boundaries); absent on '...' gaps. */
    page?: number | null;
    active: boolean;
}

export interface PaginationMeta {
    current_page: number;
    from: number | null;
    last_page: number;
    links: PageLink[];
    path: string;
    per_page: number;
    to: number | null;
    total: number;
}

export interface PaginationLinks {
    first: string;
    last: string;
    prev: string | null;
    next: string | null;
}

/** lang/en/pagination.php — locale is always the API's app locale (en). */
const LABEL_PREVIOUS = '&laquo; Previous';
const LABEL_NEXT = 'Next &raquo;';

const ON_EACH_SIDE = 3; // AbstractPaginator::$onEachSide default
const PAGE_PARAM = 'page'; // default pageName

export function lastPageOf(page: Pick<LengthAwarePage<unknown>, 'total' | 'perPage'>): number {
    return Math.max(Math.ceil(page.total / Math.max(page.perPage, 1)), 1);
}

function hasMorePages(page: LengthAwarePage<unknown>): boolean {
    return page.currentPage < lastPageOf(page);
}

export function firstItemOf(page: LengthAwarePage<unknown>): number | null {
    return page.items.length > 0 ? (page.currentPage - 1) * page.perPage + 1 : null;
}

export function lastItemOf(page: LengthAwarePage<unknown>): number | null {
    return page.items.length > 0 ? firstItemOf(page)! + page.items.length - 1 : null;
}

/** AbstractPaginator::url — path?page=N (no appends; controllers never call them). */
function pageUrl(path: string, page: number): string {
    const normalized = Math.max(page, 1);
    return `${path}${path.includes('?') ? '&' : '?'}${PAGE_PARAM}=${normalized}`;
}

/** PHP range()/mapWithKeys: ordered page→url map; from > to yields empty. */
function urlRange(from: number, to: number, path: string): Map<number, string> {
    const urls = new Map<number, string>();
    for (let p = from; p <= to; p++) urls.set(p, pageUrl(path, p));
    return urls;
}

/** UrlWindow::make */
function urlWindow(page: LengthAwarePage<unknown>, path: string): {
    first: Map<number, string> | null;
    slider: Map<number, string> | null;
    last: Map<number, string> | null;
} {
    const last = lastPageOf(page);

    // UrlWindow::get — small paginator (< 14 pages): every page, no slider.
    if (last < ON_EACH_SIDE * 2 + 8) {
        return { first: urlRange(1, last, path), slider: null, last: null };
    }

    const window = ON_EACH_SIDE + 4;
    const hasPages = page.currentPage !== 1 || hasMorePages(page);
    if (!hasPages) return { first: null, slider: null, last: null };

    if (page.currentPage <= window) {
        return {
            first: urlRange(1, window + ON_EACH_SIDE, path),
            slider: null,
            last: urlRange(last - 1, last, path),
        };
    }
    if (page.currentPage > last - window) {
        return {
            first: urlRange(1, 2, path),
            slider: null,
            last: urlRange(last - (window + (ON_EACH_SIDE - 1)), last, path),
        };
    }
    return {
        first: urlRange(1, 2, path),
        slider: urlRange(page.currentPage - ON_EACH_SIDE, page.currentPage + ON_EACH_SIDE, path),
        last: urlRange(last - 1, last, path),
    };
}

/** LengthAwarePaginator::linkCollection */
export function linkCollection(page: LengthAwarePage<unknown>, path: string): PageLink[] {
    const w = urlWindow(page, path);
    const parts: Array<Map<number, string> | '...'> = [];

    // elements(): array_filter([first, '...' if is_array(slider), slider,
    // '...' if is_array(last), last]) — nulls and empties drop out.
    if (w.first && w.first.size > 0) parts.push(w.first);
    if (w.slider) parts.push('...', w.slider);
    if (w.last && w.last.size > 0) parts.push('...', w.last);

    const links: PageLink[] = [];
    for (const part of parts) {
        if (part === '...') {
            // Gap entry — note: no `page` key in Laravel's serialization.
            links.push({ url: null, label: '...', active: false });
            continue;
        }
        for (const [number, url] of part) {
            links.push({
                url,
                label: String(number),
                page: number,
                active: page.currentPage === number,
            });
        }
    }

    links.unshift(
        // prepend previous
        {
            url: page.currentPage > 1 ? pageUrl(path, page.currentPage - 1) : null,
            label: LABEL_PREVIOUS,
            page: page.currentPage > 1 ? page.currentPage - 1 : null,
            active: false,
        },
    );
    links.push(
        // push next
        {
            url: hasMorePages(page) ? pageUrl(path, page.currentPage + 1) : null,
            label: LABEL_NEXT,
            page: hasMorePages(page) ? page.currentPage + 1 : null,
            active: false,
        },
    );
    return links;
}

/** ResourceCollection::meta — toArray minus data + the four *_url keys. */
export function buildMeta(page: LengthAwarePage<unknown>, path: string): PaginationMeta {
    return {
        current_page: page.currentPage,
        from: firstItemOf(page),
        last_page: lastPageOf(page),
        links: linkCollection(page, path),
        path,
        per_page: page.perPage,
        to: lastItemOf(page),
        total: page.total,
    };
}

/** ResourceCollection::paginationLinks */
export function buildLinks(page: LengthAwarePage<unknown>, path: string): PaginationLinks {
    return {
        first: pageUrl(path, 1),
        last: pageUrl(path, lastPageOf(page)),
        prev: page.currentPage > 1 ? pageUrl(path, page.currentPage - 1) : null,
        next: hasMorePages(page) ? pageUrl(path, page.currentPage + 1) : null,
    };
}
