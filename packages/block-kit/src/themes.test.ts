import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_VALUE,
  themeRegistry,
  type ThemeDefinition,
} from "./generated/themes";

const here = dirname(fileURLToPath(import.meta.url));
const contracts = resolve(here, "../../../contracts");

const canonical = JSON.parse(
  readFileSync(resolve(contracts, "themes.json"), "utf8"),
) as { themes: ThemeDefinition[] };

describe("theme registry parity with contracts/themes.json", () => {
  it("matches the canonical entries", () => {
    expect([...themeRegistry]).toEqual(canonical.themes);
  });

  it("keeps values unique and pins the default", () => {
    const values = themeRegistry.map((theme) => theme.value);
    expect(new Set(values).size).toBe(values.length);
    expect(values).toContain(DEFAULT_THEME_VALUE);
  });
});
