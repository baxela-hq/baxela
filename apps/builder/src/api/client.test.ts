import { afterEach, describe, expect, it, vi } from "vitest";
import { BuilderApiClient, BINDINGS_TIMEOUT_MS, DEFAULT_TIMEOUT_MS } from "./client";

// Q9–Q11 (plan §12): the builder client contract (§8.6).

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function makeClient(fetchFn: typeof fetch, extra: Partial<ConstructorParameters<typeof BuilderApiClient>[0]> = {}) {
  return new BuilderApiClient({
    baseUrl: "https://api.example.com/api/v1",
    fetchFn,
    getToken: () => "tok-123",
    getTenantId: () => "42",
    getLocale: () => "fa",
    onUnauthorized: () => {},
    ...extra,
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("request headers (Q9)", () => {
  it("carries Authorization, X-Tenant-Id, Accept-Language; credentials omit; no Cookie", async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ data: { ok: true } })) as unknown as typeof fetch;
    const client = makeClient(fetchFn);
    await client.get("/builder/admin/context");
    const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.example.com/api/v1/builder/admin/context");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer tok-123");
    expect(headers["X-Tenant-Id"]).toBe("42");
    expect(headers["Accept-Language"]).toBe("fa");
    expect(headers.Accept).toBe("application/json");
    expect(headers.Cookie).toBeUndefined();
    expect(init.credentials).toBe("omit");
  });

  it("sends Content-Type only with a body", async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ data: {} })) as unknown as typeof fetch;
    const client = makeClient(fetchFn);
    await client.post("/builder/admin/bindings/resolve", { sources: [], locale: "en" });
    const calls = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls;
    const init = calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
  });
});

describe("timeouts and retries (Q10)", () => {
  it("binding timeout constant is 5,000 ms and the default 15,000 ms", () => {
    expect(BINDINGS_TIMEOUT_MS).toBe(5000);
    expect(DEFAULT_TIMEOUT_MS).toBe(15000);
  });

  it("aborts the binding request after 5,000 ms without retrying", async () => {
    vi.useFakeTimers();
    let aborted = false;
    const fetchFn = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => {
            aborted = true;
            const error = new Error("aborted");
            error.name = "AbortError";
            reject(error);
          });
        }),
    ) as unknown as typeof fetch;
    const client = makeClient(fetchFn);
    const promise = client.post(
      "/builder/admin/bindings/resolve",
      { sources: [{ provider: "catalog.products", query: {} }], locale: "en" },
      { timeoutMs: BINDINGS_TIMEOUT_MS },
    );
    const assertion = expect(promise).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(4999);
    expect(aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await assertion;
    expect(aborted).toBe(true);
    expect((fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(1);
  });
});

describe("network failure message (Q11)", () => {
  it("a TypeError from fetch names the API origin", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    const client = makeClient(fetchFn);
    await expect(client.get("/builder/admin/context")).rejects.toThrow(
      /The API at https:\/\/api\.example\.com could not be reached/,
    );
  });
});

describe("401 handling", () => {
  it("clears the session via the callback and throws", async () => {
    const onUnauthorized = vi.fn();
    const fetchFn = vi.fn(async () => jsonResponse({ message: "Unauthenticated" }, 401)) as unknown as typeof fetch;
    const client = makeClient(fetchFn, { onUnauthorized });
    await expect(client.get("/builder/admin/context")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

describe("422 codes", () => {
  it("exposes the §3.5 codes from the error body", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse({ message: "builder.layout.invalid", errors: ["layout.blocks", "props.rule:heading"] }, 422),
    ) as unknown as typeof fetch;
    const client = makeClient(fetchFn);
    const error = await client
      .put("/content/admin/pages/1/layouts/en", { revision: 0, layout: { version: 1, blocks: [] } })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 422, codes: ["layout.blocks", "props.rule:heading"] });
  });
});
