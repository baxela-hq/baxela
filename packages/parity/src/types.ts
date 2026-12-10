// Parity harness type surface. A spec is a JSON request blueprint; a golden
// is the committed Laravel response contract; the differ compares a replay
// against the golden after both sides get the spec's opt-in normalizers.

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestSpec {
    method: HttpMethod;
    /** Path after the API root, e.g. /core/public/countries. */
    path: string;
    /** spatie/qs-style query object (filter[name], filter[name][], sort, page, per_page ...). */
    query?: Record<string, unknown>;
    /** Extra request headers (Accept/Content-Type are always set by the client). */
    headers?: Record<string, string>;
    body?: unknown;
    /**
     * Tenant host for X-Tenant-Host host-based resolution. Defaults to
     * config.tenantHost; `null` sends no tenant signal (exercises the
     * not-found path).
     */
    tenantHost?: string | null;
    /** Send X-Tenant-Id (admin/super-admin selection) instead of a host. */
    tenantId?: number | null;
}

export type AuthSpec =
    | { mode: 'none' }
    | { mode: 'super-admin' }
    | { mode: 'admin'; permission?: string }
    | { mode: 'user'; role?: string }
    | { mode: 'machine'; abilities: string[] };

export interface Capture {
    name: string;
    request: RequestSpec;
}

/** The four opt-in normalizer rules (MASTER R1-12); each is safety-bounded. */
export type NormalizerRule = 'ids' | 'timestamps' | 'fileUrls' | 'sortArraysByKey' | 'tokens' | 'enumValues' | 'generatedIds';

export interface NormalizerSpec {
    rule: NormalizerRule;
    /**
     * Explicit JSON paths only — never '*' or a whole-object path. Grammar:
     * `data[].id`, `meta.current_page`, `checks.0.?column?` (wrap dotted keys
     * in `?…?`).
     */
    fields?: string[];
    /** ids: name of a stable fixture map in specs/fixtures/ids.json. */
    fixtureMap?: string;
    /** sortArraysByKey: item key to sort by (defaults to `id`). */
    sortBy?: string;
    /** Required on every normalizer: the logged reason it is safe (forbidden move guard). */
    reason: string;
    /** enumValues only: the declared engine-specific values that canonicalize to a placeholder. */
    values?: string[];
}

export type BinaryCompare = 'sha256' | 'decoded' | 'structure';

export interface BinaryExpectation {
    /** byte equality | decoded (pixel/text)+metadata | size-tolerant structural. */
    compare: BinaryCompare;
    media?: 'image' | 'pdf' | 'none';
}

export interface Spec {
    id: string;
    module: string;
    /** Single-request spec (mutually exclusive with captures). */
    request?: RequestSpec;
    /** Scripted flow — each capture is replayed in order. */
    captures?: Capture[];
    auth?: AuthSpec;
    /** Per-spec extra headers (merged over defaults). */
    headers?: Record<string, string>;
    seedFixtures?: string[];
    /** Capability/phase this spec needs; skipped-with-report until completed. */
    requiresPhase?: string;
    /** Free-form; REQUIRED to reference every normalizer's reason (guard). */
    notes?: string;
    normalize?: NormalizerSpec[];
    /** Body fields to redact from goldens (tokens/OTP — never stored raw). */
    redact?: string[];
    binary?: BinaryExpectation;
}

export interface BinaryDescriptor {
    content_type: string;
    content_disposition: string | null;
    content_length: number;
    sha256: string;
}

export interface GoldenResponse {
    name: string;
    request: RequestSpec;
    authMode: AuthSpec['mode'];
    status: number;
    headers: Record<string, string>;
    body: unknown;
    binary: BinaryDescriptor | null;
    redactions: string[];
}

export interface Golden {
    specId: string;
    module: string;
    recordedAt: string;
    laravelBaseUrl: string;
    responses: GoldenResponse[];
}

export type Outcome = 'PASS' | 'DIFF' | 'SKIPPED' | 'ERROR';

export interface SpecResult {
    specId: string;
    module: string;
    outcome: Outcome;
    captures?: Array<{ name: string; outcome: Outcome }>;
    reason?: string;
    error?: string;
    diffFile?: string;
    durationMs: number;
}

export interface RunSummary {
    runId: string;
    startedAt: string;
    finishedAt: string;
    laravelBaseUrl: string;
    nestBaseUrl: string;
    mode: 'record' | 'replay' | 'check';
    module: string | null;
    counts: Record<Outcome, number>;
    results: SpecResult[];
    skippedByPhase: Record<string, string[]>;
}

export interface CapabilityRegistry {
    completedPhases: string[];
    capabilities: Record<string, string>;
}
