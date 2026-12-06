import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { sanitizeRichText, validateRichText } from "./sanitize";

const here = dirname(fileURLToPath(import.meta.url));
const contracts = resolve(here, "../../../contracts");

interface RichCase {
  id: string;
  html: string;
  backend: "accept" | "reject";
  error?: string;
  sanitized?: string | null;
}

const cases = JSON.parse(
  readFileSync(resolve(contracts, "fixtures/richtext/cases.json"), "utf8"),
) as RichCase[];

describe("rich-text corpus R1-R24 (backend verdicts)", () => {
  for (const c of cases) {
    it(`${c.id}: ${c.backend}`, () => {
      const codes = validateRichText(c.html);
      if (c.backend === "accept") {
        expect(codes).toEqual([]);
      } else {
        expect(codes).toContain(c.error);
      }
    });
  }
});

describe("rich-text corpus sanitizer output", () => {
  for (const c of cases) {
    if (c.sanitized === null || c.sanitized === undefined) continue;
    it(`${c.id}: sanitizer`, () => {
      expect(sanitizeRichText(c.html)).toBe(c.sanitized);
    });
  }
});
