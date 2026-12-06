// The builder API client (plan §8.6), written on the storefront's
// lib/api/client.ts pattern: fetch with an abort signal, one absolute
// base URL called cross-origin, no cookies, no retries.

import { apiBaseUrlString } from "./base-url";
import { clearSession, getSession } from "./session";

export const DEFAULT_TIMEOUT_MS = 15_000;
/** bindings/resolve has its own 5,000 ms client timeout (§8.6). */
export const BINDINGS_TIMEOUT_MS = 5_000;

export class ApiError extends Error {
  readonly status: number;
  /** §3.5 error codes when the backend sent them (422 bodies). */
  readonly codes: string[];
  readonly body: unknown;

  constructor(status: number, message: string, body?: unknown, codes: string[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.codes = codes;
  }
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  /** Raw body (e.g. FormData for media upload); sent as-is. */
  rawBody?: BodyInit;
  timeoutMs?: number;
  /** Skip Authorization/X-Tenant-Id (sign-in endpoints). */
  unauthenticated?: boolean;
  acceptLanguage?: string;
  signal?: AbortSignal;
}

export interface ApiClientDeps {
  baseUrl?: string;
  fetchFn?: typeof fetch;
  onUnauthorized?: () => void;
  getToken?: () => string | null;
  getTenantId?: () => string | null;
  getLocale?: () => string;
}

function extractCodes(body: unknown): string[] {
  if (body === null || typeof body !== "object") return [];
  const record = body as Record<string, unknown>;
  const candidates = [record["codes"], record["error_codes"], record["errors"]];
  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.every((c) => typeof c === "string")) {
      return candidate as string[];
    }
    if (candidate !== null && typeof candidate === "object") {
      // Laravel validation shape: { field: ["msg", ...] } — keep keys only
      // when no machine codes are present elsewhere.
      const keys = Object.keys(candidate as Record<string, unknown>);
      if (keys.length > 0 && candidates.indexOf(candidate) === 2) return keys;
    }
  }
  const error = record["error"];
  if (typeof error === "string") return [error];
  if (error !== null && typeof error === "object") {
    const nested = extractCodes(error);
    if (nested.length > 0) return nested;
  }
  return [];
}

function extractMessage(body: unknown, fallback: string): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record["message"] === "string") return record["message"];
    const error = record["error"];
    if (typeof error === "string") return error;
    if (error !== null && typeof error === "object") {
      return extractMessage(error, fallback);
    }
  }
  return fallback;
}

export class BuilderApiClient {
  readonly baseUrl: string;
  readonly origin: string;
  private readonly fetchFn: typeof fetch;
  private readonly onUnauthorized: () => void;
  private readonly getToken: () => string | null;
  private readonly getTenantId: () => string | null;
  private readonly getLocale: () => string;

  constructor(deps: ApiClientDeps = {}) {
    this.baseUrl = apiBaseUrlString(
      deps.baseUrl ?? process.env.NEXT_PUBLIC_API_BASE_URL,
      process.env.NODE_ENV,
    );
    this.origin = new URL(this.baseUrl).origin;
    this.fetchFn = deps.fetchFn ?? ((...args) => fetch(...args));
    this.onUnauthorized =
      deps.onUnauthorized ??
      (() => {
        clearSession();
        if (typeof window !== "undefined" && window.location.pathname !== "/sign-in") {
          // The client is router-agnostic (also used outside React
          // components); a hard navigation is the intended fallback.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/sign-in");
        }
      });
    this.getToken = deps.getToken ?? (() => getSession()?.token ?? null);
    this.getTenantId = deps.getTenantId ?? (() => getSession()?.tenantId ?? null);
    this.getLocale = deps.getLocale ?? (() => getSession()?.locale ?? "en");
  }

  async request<T = unknown>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const url = `${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const signal = options.signal
      ? typeof AbortSignal.any === "function"
        ? AbortSignal.any([options.signal, controller.signal])
        : options.signal
      : controller.signal;

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Accept-Language": options.acceptLanguage ?? this.getLocale(),
    };
    if (!options.unauthenticated) {
      const token = this.getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const tenantId = this.getTenantId();
      if (tenantId) headers["X-Tenant-Id"] = tenantId;
    }
    const hasBody = options.body !== undefined || options.rawBody !== undefined;
    if (hasBody && options.rawBody === undefined) {
      headers["Content-Type"] = "application/json";
    }

    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method: options.method ?? (hasBody ? "POST" : "GET"),
        headers,
        body: options.rawBody ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
        credentials: "omit",
        signal,
      });
    } catch (error) {
      if (error instanceof TypeError) {
        throw new ApiError(
          0,
          `The API at ${this.origin} could not be reached. Check NEXT_PUBLIC_API_BASE_URL and that this origin is allowed by the backend CORS configuration.`,
        );
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 401 && !options.unauthenticated) {
      this.onUnauthorized();
      throw new ApiError(401, "Your session has expired. Please sign in again.");
    }

    const text = await response.text();
    let parsed: unknown = null;
    if (text !== "") {
      try {
        parsed = JSON.parse(text) as unknown;
      } catch {
        parsed = text;
      }
    }

    if (!response.ok) {
      throw new ApiError(
        response.status,
        extractMessage(parsed, `Request failed (${response.status})`),
        parsed,
        extractCodes(parsed),
      );
    }

    // Laravel resource envelope: { data: ... } is unwrapped by callers
    // through `data()` below; request() returns the parsed body.
    return parsed as T;
  }

  get<T = unknown>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: "GET" });
  }

  post<T = unknown>(path: string, body: unknown, options: ApiRequestOptions = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: "POST", body });
  }

  put<T = unknown>(path: string, body: unknown, options: ApiRequestOptions = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: "PUT", body });
  }

  patch<T = unknown>(path: string, body: unknown, options: ApiRequestOptions = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: "PATCH", body });
  }

  delete<T = unknown>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: "DELETE" });
  }
}

/** Unwraps the `{ data }` envelope Laravel resources return. */
export function dataOf<T>(body: unknown): T {
  if (body !== null && typeof body === "object" && "data" in (body as Record<string, unknown>)) {
    return (body as { data: T }).data;
  }
  return body as T;
}

let defaultClient: BuilderApiClient | null = null;

export function apiClient(): BuilderApiClient {
  defaultClient ??= new BuilderApiClient();
  return defaultClient;
}
