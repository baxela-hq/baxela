import type { Request } from 'express';
import { collection, paginated, single } from './mapper';
import type { LengthAwarePage } from './paginator';

/**
 * Port of App\Http\Controllers\Controller (the Laravel base is empty; the
 * response envelope lives in the resource layer, which maps to these helpers).
 * Feature controllers extend this so list/show endpoints share one envelope.
 */
export abstract class BaseController {
    /** Show endpoint: { data: {...} }. */
    protected respondSingle<T>(resource: T) {
        return single(resource);
    }

    /** Non-paginated list: { data: [...] }. */
    protected respondCollection<T>(items: T[]) {
        return collection(items);
    }

    /** Paginated list: { data, links, meta } in Laravel's exact shape. */
    protected respondPaginated<T>(page: LengthAwarePage<T>, req: Request) {
        return paginated(page, req);
    }
}
