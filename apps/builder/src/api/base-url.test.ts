import { describe, expect, it, vi } from "vitest";
import { resolveApiBaseUrl } from "./base-url";

// Q1–Q8 (plan §12): NEXT_PUBLIC_API_BASE_URL resolution (§8.6).

describe("resolveApiBaseUrl (Q1–Q8)", () => {
  it("Q1: accepted unchanged", () => {
    expect(resolveApiBaseUrl("https://api.example.com/api/v1", "production").toString()).toBe(
      "https://api.example.com/api/v1",
    );
  });

  it("Q2: trailing slash removed", () => {
    expect(resolveApiBaseUrl("http://localhost:8085/api/v1/", "production").toString()).toBe(
      "http://localhost:8085/api/v1",
    );
  });

  it("Q3: whitespace trimmed", () => {
    expect(resolveApiBaseUrl("  https://api.example.com/api/v1  ", "production").toString()).toBe(
      "https://api.example.com/api/v1",
    );
  });

  it("Q4: wrong paths rejected", () => {
    expect(() => resolveApiBaseUrl("http://localhost:8085", "production")).toThrow(/\/api\/v1/);
    expect(() => resolveApiBaseUrl("http://localhost:8085/api", "production")).toThrow(/\/api\/v1/);
  });

  it("Q5: non-http(s) and schemeless rejected", () => {
    expect(() => resolveApiBaseUrl("ftp://api.example.com/api/v1", "production")).toThrow(/http/);
    expect(() => resolveApiBaseUrl("api.example.com/api/v1", "production")).toThrow();
  });

  it("Q6: credentials, query and fragment rejected", () => {
    expect(() => resolveApiBaseUrl("https://user:pass@api.example.com/api/v1", "production")).toThrow(
      /credentials/,
    );
    expect(() => resolveApiBaseUrl("https://api.example.com/api/v1?a=1", "production")).toThrow(/query/);
    expect(() => resolveApiBaseUrl("https://api.example.com/api/v1#x", "production")).toThrow(/fragment/);
  });

  it("Q7: absent in production throws naming the variable", () => {
    expect(() => resolveApiBaseUrl(undefined, "production")).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
    expect(() => resolveApiBaseUrl("", "production")).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
  });

  it("Q8: absent in development falls back with one warning", () => {
    const warn = vi.fn();
    const url = resolveApiBaseUrl(undefined, "development", { warn });
    expect(url.toString()).toBe("http://localhost:8085/api/v1");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("NEXT_PUBLIC_API_BASE_URL");
  });
});
