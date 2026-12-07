import { AsyncLocalStorage } from 'node:async_hooks';

// Request-scoped context over AsyncLocalStorage. F extends this with the
// tenancy fields (tenant id, mode, membership) — the shape here matches the
// fields Laravel stashes per request (requestId, locale, actor).
export interface RequestContext {
    requestId: string;
    locale?: string;
    actorId?: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithContext<T>(ctx: RequestContext, fn: () => Promise<T>): Promise<T> {
    return storage.run(ctx, fn);
}

export function getRequestContext(): RequestContext | undefined {
    return storage.getStore();
}

export function patchRequestContext(patch: Partial<RequestContext>): void {
    const store = storage.getStore();
    if (store) Object.assign(store, patch);
}
