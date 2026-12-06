import { describe, expect, it } from "vitest";
import { blockedOrigin } from "./media-origin-banner";

describe("blockedOrigin (Q18 banner extraction)", () => {
  it("extracts http(s) origins with ports", () => {
    expect(blockedOrigin("http://localhost:9001/probe.png")).toBe("http://localhost:9001");
    expect(blockedOrigin("https://cdn.example.com/a/b.jpg?x=1")).toBe("https://cdn.example.com");
  });

  it("returns null for non-http URIs and junk", () => {
    expect(blockedOrigin("data:image/png;base64,AAAA")).toBeNull();
    expect(blockedOrigin("blob:http://localhost:3001/uuid")).toBeNull();
    expect(blockedOrigin("not a url")).toBeNull();
    expect(blockedOrigin("")).toBeNull();
  });
});
