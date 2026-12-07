// Message catalogs — port of Modules\{module}\lang\en\errors.php.
// Resolution (ExceptionHelper parity):
//   !isSafe                → core.errors.internal_server_error
//   'http.X'               → core.errors.X
//   'module.rest.of.code'  → module.errors.rest.of.code  (first segment = module)
//   missing translation    → the code itself
// Placeholders use Laravel's :param syntax, interpolated from messageParams.

export const CORE_ERRORS: Record<string, unknown> = {
    '401': 'Unauthorized',
    '403': 'Forbidden',
    '404': 'Resource not found',
    '422': 'Validation failed',
    '429': 'Too many requests. Please try again later.',
    '500': 'Something went wrong',
    internal_server_error: 'Something went wrong',

    idempotency: {
        in_progress: 'Another request is still processing this key. Retry shortly.',
        unresolved:
            'This request committed but its response is unavailable; retry with a new idempotency key.',
        principal_missing: 'An authenticated session or a cart token is required for this request.',
    },
    failed_jobs: {
        not_found: 'The failed job was not found',
        search_too_short: 'The exception search must be at least :min characters',
    },
    fx_no_default_currency: 'No default currency is configured.',
    base_mismatch: 'The provider returned rates for a different base currency. Rates were not modified.',
    stale_rates: 'The provider returned stale rates. Rates were not modified.',
    invalid_timestamp: 'The provider returned an invalid rate timestamp. Rates were not modified.',
    missing_api_key: 'No FX provider API key is configured. Rates were not modified.',
    sync_failed: 'The FX sync failed. Rates were not modified.',
    fx: {
        sync_in_progress: 'Another FX sync is already running.',
        provider_auth_failed: 'The FX provider rejected the API key.',
        provider_forbidden: 'The FX provider plan does not allow this request.',
        provider_http_error: 'The FX provider request failed.',
        provider_timeout: 'The FX provider did not respond in time.',
        invalid_provider_document: 'The FX provider returned an unreadable response.',
    },
    extensions: {
        not_installed: 'The extension :slug is not installed.',
    },
    platform_setting: {
        missing: 'The platform setting :name is missing or invalid.',
    },
    tenant: {
        not_found: 'The store could not be found',
        suspended: 'This store is currently unavailable',
        selection_required: 'Select a store to continue',
        membership_required: 'You do not have access to a store',
    },

    // Nest-port kernel addition (no Laravel counterpart): fail-closed gateway
    // placeholders until the owning module phase registers the real impl.
    gateway: {
        unimplemented: 'This capability is not available yet.',
    },
};

// Modules register their catalog here (module name → nested map).
// Per-module files live beside their exceptions (modules/<m>/exceptions/lang).
export const MODULE_ERROR_CATALOGS: Record<string, Record<string, unknown>> = {};

export function registerErrorCatalog(module: string, catalog: Record<string, unknown>): void {
    MODULE_ERROR_CATALOGS[module] = catalog;
}

function lookup(catalog: Record<string, unknown>, dotted: string): string | undefined {
    let node: unknown = catalog;
    for (const part of dotted.split('.')) {
        if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
            node = (node as Record<string, unknown>)[part];
        } else {
            return undefined;
        }
    }
    return typeof node === 'string' ? node : undefined;
}

function interpolate(template: string, params: Record<string, unknown>): string {
    return template.replace(/:(\w+)/g, (_, key: string) =>
        key in params ? String(params[key]) : `:${key}`,
    );
}

/** ExceptionHelper.resolve_translation_key parity. */
export function resolveTranslationKey(code: string): { module: string; key: string } | undefined {
    if (code.startsWith('http.')) {
        return { module: 'core', key: code.slice('http.'.length) };
    }
    // PHP explode('.', $code, 2): first segment is the module, the REST of the
    // string (dots included) is the key. JS split('.', 2) truncates instead,
    // so slice on the first dot.
    const dot = code.indexOf('.');
    if (dot > 0) {
        return { module: code.slice(0, dot), key: code.slice(dot + 1) };
    }
    return undefined;
}

/** ExceptionHelper.resolve_exception_message parity. */
export function resolveErrorMessage(
    code: string,
    isSafe: boolean,
    messageParams: Record<string, unknown> = {},
): string {
    if (!isSafe) {
        return lookup(CORE_ERRORS, 'internal_server_error') ?? code;
    }
    const target = resolveTranslationKey(code);
    if (!target) return code;
    const catalog = target.module === 'core' ? CORE_ERRORS : MODULE_ERROR_CATALOGS[target.module];
    if (!catalog) return code;
    const template = lookup(catalog, target.key);
    if (template === undefined) return code; // missing translation → the code itself
    return interpolate(template, messageParams);
}
