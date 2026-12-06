import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  parseFrameAncestors,
  parseMediaOrigins,
} from "./base-url";

// Q16–Q17 (plan §12): builder CSP and media-origin validation (§8.6).

describe("buildContentSecurityPolicy (Q16)", () => {
  it("img-src/connect-src are exactly the configured origins", () => {
    const policy = buildContentSecurityPolicy({
      apiOrigin: "https://api.example.com",
      storefrontOrigin: "https://shop.example.com",
      mediaOrigins: ["https://cdn.example.com", "https://images.example.com:8443"],
    });
    const directives = Object.fromEntries(
      policy.split("; ").map((part) => {
        const [name, ...rest] = part.split(" ");
        return [name, rest.join(" ")];
      }),
    );
    expect(directives["default-src"]).toBe("'self'");
    expect(directives["connect-src"]).toBe("'self' https://api.example.com");
    expect(directives["img-src"]).toBe(
      "'self' data: blob: https://api.example.com https://shop.example.com https://cdn.example.com https://images.example.com:8443",
    );
    expect(directives["frame-ancestors"]).toBe("'none'");
    // script/style carry Next's bootstrap 'unsafe-inline' (storefront
    // precedent) — keywords, not origins: no other origin appears.
    expect(directives["script-src"]).toBe("'self' 'unsafe-inline'");
    expect(directives["style-src"]).toBe("'self' 'unsafe-inline'");
    expect(Object.keys(directives).sort()).toEqual([
      "connect-src",
      "default-src",
      "frame-ancestors",
      "img-src",
      "script-src",
      "style-src",
    ]);
  });
});

describe("parseFrameAncestors (E2)", () => {
  it("accepts exact origins and keeps 'none' when unset", () => {
    expect(parseFrameAncestors("http://localhost:5173, https://admin.example.com")).toEqual([
      "http://localhost:5173",
      "https://admin.example.com",
    ]);
    expect(parseFrameAncestors(undefined)).toEqual([]);
    expect(parseFrameAncestors("")).toEqual([]);
  });

  it.each(["*", "https://admin.example.com/panel", "admin.example.com"])(
    "rejects %s naming the entry",
    (entry) => {
      expect(() => parseFrameAncestors(entry)).toThrow(/BUILDER_FRAME_ANCESTORS/);
    },
  );

  it("the policy embeds the allowlist", () => {
    const policy = buildContentSecurityPolicy({
      apiOrigin: "https://api.example.com",
      frameAncestors: parseFrameAncestors("http://localhost:5173"),
    });
    expect(policy).toContain("frame-ancestors http://localhost:5173");
  });
});

describe("parseMediaOrigins (Q17)", () => {
  it("accepts exact origins", () => {
    const origins = parseMediaOrigins("https://cdn.example.com, https://images.example.com:8443");
    expect(origins.map((o) => o.origin)).toEqual([
      "https://cdn.example.com",
      "https://images.example.com:8443",
    ]);
  });

  it.each(["*", "https:", "https://cdn.example.com/media", "https://user@cdn.example.com", "cdn.example.com"])(
    "rejects %s naming the entry",
    (entry) => {
      expect(() => parseMediaOrigins(entry)).toThrow(new RegExp(entry.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    },
  );

  it("empty input yields no origins", () => {
    expect(parseMediaOrigins(undefined)).toEqual([]);
    expect(parseMediaOrigins("")).toEqual([]);
  });
});
