import { describe, expect, it } from "vitest";
import { parseStyleKit, styleKitCss } from "./style-kit";

describe("style kit", () => {
  it("stays inert when unset or empty", () => {
    expect(parseStyleKit(null)).toBeNull();
    expect(parseStyleKit("{}")).toBeNull();
    expect(styleKitCss("{}")).toBeNull();
    expect(styleKitCss("not json")).toBeNull();
  });

  it("maps colors and font to CSS variables under both modes", () => {
    const css = styleKitCss(
      JSON.stringify({ colors: { primary: "#123456" }, fontFamily: "Georgia, serif" }),
    );
    expect(css).toBe(
      ':root{--primary:#123456;--font-sans:Georgia, serif}html[data-mode="dark"]{--primary:#123456;--font-sans:Georgia, serif}',
    );
  });

  it("rejects breakout attempts and unknown keys", () => {
    expect(parseStyleKit('{"colors":{"primary":"red"}}')).toBeNull();
    expect(parseStyleKit('{"colors":{"nope":"#123456"}}')).toBeNull();
    expect(parseStyleKit('{"fontFamily":"x; } body{display:none}"}')).toBeNull();
    expect(parseStyleKit('{"unknown":true}')).toBeNull();
  });
});
