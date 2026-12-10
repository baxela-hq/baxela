// Port of Modules/Core/app/Utils/Pagination.php + Laravel page resolution.
//
// Laravel semantics preserved (they differ per parameter, on purpose):
//   - per_page: intval() — lenient, leading-numeric strings parse
//     ("50x" → 50), anything else → 0 → clamped up to 1.
//   - page: filter_var(FILTER_VALIDATE_INT) — strict integer string, and
//     must be >= 1; anything else resolves to page 1.

export const DEFAULT_PER_PAGE = 15;
export const MAX_PER_PAGE = 100;

/** Laravel intval() for the page-size path: leading integer, else 0. */
function intval(value: unknown): number {
    if (typeof value === 'number') return Math.trunc(value);
    const parsed = parseInt(String(value ?? ''), 10);
    return Number.isNaN(parsed) ? 0 : parsed;
}

/** Laravel FILTER_VALIDATE_INT + >= 1 for the page path. */
function strictPositiveInt(value: unknown): number {
    if (typeof value === 'number') {
        return Number.isInteger(value) && value >= 1 ? value : 1;
    }
    const raw = String(value ?? '');
    if (!/^[+-]?\d+$/.test(raw)) return 1;
    const parsed = Number(raw);
    return parsed >= 1 ? parsed : 1;
}

/** Clamped per_page from a request query (Core\Utils\Pagination::perPage). */
export function perPage(query: Record<string, unknown>): number {
    const requested =
        query.per_page === undefined || query.per_page === null
            ? DEFAULT_PER_PAGE
            : intval(query.per_page);
    return Math.min(MAX_PER_PAGE, Math.max(1, requested));
}

/** Resolved current page from a request query (paginator semantics). */
export function currentPage(query: Record<string, unknown>): number {
    return strictPositiveInt(query.page);
}
